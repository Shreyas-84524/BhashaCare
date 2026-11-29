import { Router } from "express";
import { z } from "zod";
import { getDb, withTransaction } from "../db/connection.js";
import { getLatestOpdToken, listDoctors } from "../db/queries.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";

const router = Router();

const statusSchema = z.object({
  status: z.enum(["available", "in-consultation", "on-break", "off-duty", "emergency"]),
});

const bookingSchema = z.object({
  doctorId: z.string().min(1),
  patientId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().min(4).max(10),
  reason: z.string().max(240).optional(),
});

router.get("/doctors", requireAuth, (req, res) => {
  const department = typeof req.query.department === "string" ? req.query.department : undefined;
  const query = typeof req.query.query === "string" ? req.query.query : undefined;
  const language = typeof req.query.language === "string" ? req.query.language : undefined;
  const doctors = listDoctors({ department, query, language });
  res.status(200).json({ doctors });
});

router.get("/doctors/:id/availability", requireAuth, (req, res, next) => {
  try {
    const doctorId = String(req.params.id);
    const date = typeof req.query.date === "string" ? req.query.date : "";
    const doctors = listDoctors();
    const doc = doctors.find(d => d.id === doctorId);
    if (!doc) throw new HttpError(404, "Doctor record not found.");
    res.status(200).json({
      status: doc.status,
      waitMinutes: doc.waitMinutes,
      slots: date ? doc.slotsByDate[date] ?? [] : doc.slotsByDate,
    });
  } catch (err) {
    next(err);
  }
});

router.patch("/doctors/:id/status", requireAuth, requireRole("doctor"), (req, res, next) => {
  try {
    const doctorId = String(req.params.id);
    const { status } = statusSchema.parse(req.body);
    const waitMinutes =
      status === "available" ? 10 : status === "on-break" ? 25 : status === "off-duty" ? 0 : 30;

    const db = getDb();
    const info = db
      .prepare("UPDATE doctors SET status = ?, wait_minutes = ? WHERE id = ?")
      .run(status, waitMinutes, doctorId);

    if (info.changes === 0) throw new HttpError(404, "Doctor not found.");

    const doctor = listDoctors().find(d => d.id === doctorId);
    res.status(200).json({ doctor });
  } catch (err) {
    next(err);
  }
});

router.post("/bookings", requireAuth, (req, res, next) => {
  try {
    const input = bookingSchema.parse(req.body);
    const db = getDb();

    const docRow = db
      .prepare("SELECT * FROM doctors WHERE id = ?")
      .get(input.doctorId) as Record<string, unknown> | undefined;
    const patientRow = db
      .prepare("SELECT * FROM patient_profiles WHERE id = ?")
      .get(input.patientId) as Record<string, unknown> | undefined;

    if (!docRow || !patientRow) {
      throw new HttpError(400, "Select a valid doctor and patient profile.");
    }

    const result = withTransaction(() => {
      const slot = db
        .prepare("SELECT * FROM doctor_slots WHERE doctor_id = ? AND date = ? AND time = ?")
        .get(input.doctorId, input.date, input.time) as Record<string, unknown> | undefined;

      if (!slot || slot.status === "booked") {
        throw new HttpError(409, "That slot was just booked. Please select another open time.");
      }

      db.prepare("UPDATE doctor_slots SET status = 'booked' WHERE id = ?").run(String(slot.id));

      const nextOpenRow = db
        .prepare("SELECT time FROM doctor_slots WHERE doctor_id = ? AND date = ? AND status = 'open' ORDER BY time ASC LIMIT 1")
        .get(input.doctorId, input.date) as { time?: string } | undefined;

      if (nextOpenRow?.time) {
        db.prepare("UPDATE doctors SET next_available = ? WHERE id = ?").run(nextOpenRow.time, input.doctorId);
      }

      const nowIso = new Date().toISOString();
      const bookingId = `appt-${Date.now()}`;
      const reference = `BC-${Math.floor(1000 + Math.random() * 9000)}`;
      const reason = input.reason?.trim() || "General consultation";

      db.prepare(`
        INSERT INTO bookings (
          id, reference, doctor_id, doctor_name, department, patient_id, patient_name,
          date, time, reason, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        bookingId,
        reference,
        String(docRow.id),
        String(docRow.name),
        String(docRow.department),
        String(patientRow.id),
        String(patientRow.name),
        input.date,
        input.time,
        reason,
        nowIso,
      );

      const waitMins = Number(docRow.wait_minutes);
      const tokenNumber = `OPD-${Math.floor(15 + Math.random() * 25)}`;
      const queuePos = Math.max(1, Math.round(waitMins / 5) + 1);
      const estWait = waitMins + 5;

      db.prepare(`
        INSERT INTO opd_tokens (
          id, token_number, doctor_id, doctor_name, department, room, date, time,
          queue_position, estimated_wait_minutes, patient_id, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `token-${Date.now()}`,
        tokenNumber,
        String(docRow.id),
        String(docRow.name),
        String(docRow.department),
        String(docRow.room),
        input.date,
        input.time,
        queuePos,
        estWait,
        String(patientRow.id),
        nowIso,
      );

      const notifId = `notif-${Date.now()}`;
      const regionalPreview = {
        en: `Your appointment with ${docRow.name} on ${input.date} at ${input.time} is confirmed.`,
        hi: `${docRow.name} के साथ ${input.date} को ${input.time} बजे आपका अपॉइंटमेंट कन्फर्म हो गया है।`,
        mr: `${docRow.name} यांच्यासोबत ${input.date} रोजी ${input.time} वाजता भेट निश्चित झाली आहे.`,
        gu: `${docRow.name} સાથે ${input.date} ના રોજ ${input.time} વાગ્યે એપોઇન્ટમેન્ટ કન્ફર્મ થઈ છે.`,
        bho: `${docRow.name} से ${input.date} के ${input.time} बजे वाला भेंट पक्का हो गइल बा।`,
        pa: `${docRow.name} ਨਾਲ ${input.date} ਨੂੰ ${input.time} ਵਜੇ ਤੁਹਾਡੀ ਅਪਾਇੰਟਮੈਂਟ ਪੱਕੀ ਹੋ ਗਈ ਹੈ।`,
      };

      db.prepare(`
        INSERT INTO notifications (
          id, patient_id, category, kind, title, message, regional_preview_json,
          timestamp_label, read, action_label, action_href, created_at
        ) VALUES (?, ?, 'appointments', 'appointment', ?, ?, ?, 'Just now', 0, 'View OPD Token', '/services/doctor-availability', ?)
      `).run(
        notifId,
        String(patientRow.id),
        `Appointment booked — ${docRow.name}`,
        `Ref ${reference}: ${input.date} at ${input.time} (${docRow.room}).`,
        JSON.stringify(regionalPreview),
        nowIso,
      );

      return {
        booking: {
          id: bookingId,
          reference,
          doctorId: String(docRow.id),
          doctorName: String(docRow.name),
          department: String(docRow.department),
          patientId: String(patientRow.id),
          patientName: String(patientRow.name),
          date: input.date,
          time: input.time,
          reason,
          createdAt: nowIso,
        },
        opdToken: {
          tokenNumber,
          doctorId: String(docRow.id),
          doctorName: String(docRow.name),
          department: String(docRow.department),
          room: String(docRow.room),
          date: input.date,
          time: input.time,
          queuePosition: queuePos,
          estimatedWaitMinutes: estWait,
        },
        notification: {
          id: notifId,
          patientId: String(patientRow.id),
          category: "appointments",
          kind: "appointment",
          title: `Appointment booked — ${docRow.name}`,
          message: `Ref ${reference}: ${input.date} at ${input.time} (${docRow.room}).`,
          regionalPreview,
          timestamp: "Just now",
          read: false,
          actionLabel: "View OPD Token",
          actionHref: "/services/doctor-availability",
        },
      };
    });

    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

router.post("/opd-token/advance", requireAuth, (_req, res, next) => {
  try {
    const db = getDb();
    const latest = db
      .prepare("SELECT * FROM opd_tokens ORDER BY rowid DESC LIMIT 1")
      .get() as Record<string, unknown> | undefined;

    if (!latest) throw new HttpError(404, "No active OPD token found.");

    const currentPos = Number(latest.queue_position);
    const currentWait = Number(latest.estimated_wait_minutes);
    const nextPos = Math.max(1, currentPos - 1);
    const nextWait = nextPos === 1 ? 3 : Math.max(5, currentWait - 5);

    db.prepare("UPDATE opd_tokens SET queue_position = ?, estimated_wait_minutes = ? WHERE id = ?").run(
      nextPos,
      nextWait,
      String(latest.id),
    );

    res.status(200).json({ opdToken: getLatestOpdToken() });
  } catch (err) {
    next(err);
  }
});

export default router;
