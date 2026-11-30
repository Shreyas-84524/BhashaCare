import { Router } from "express";
import { z } from "zod";
import { getDb, withTransaction } from "../db/connection.js";
import { listDoses, listPatientProfiles, listPrescriptions } from "../db/queries.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";
import { evaluatePrescriptionSafety } from "../services/safetyCheck.js";
import type { MedicineDose } from "../types/domain.js";
import { clinicToday } from "../utils/crypto.js";

const router = Router();

const prescriptionItemSchema = z.object({
  id: z.string().optional(),
  medicineName: z.string().trim().min(1),
  strength: z.string().trim().min(1),
  dosage: z.string().trim().min(1),
  frequency: z.string().trim().min(1),
  timingSlot: z.enum(["morning", "afternoon", "evening", "night"]),
  scheduledTime: z.string().regex(/^\d{2}:\d{2}$/),
  durationDays: z.number().int().min(1).max(365),
  instructions: z.string().trim().optional().default("Take as directed by clinician."),
});

const approveSchema = z.object({
  patientId: z.string().min(1),
  doctorId: z.string().min(1),
  medicines: z.array(prescriptionItemSchema).min(1, "Add at least one medicine before approving."),
  clinicianNotes: z.string().max(1000).optional().default(""),
  source: z.enum(["doctor-workspace", "description-pad"]),
});

const safetyCheckSchema = z.object({
  patientId: z.string().min(1),
  medicines: z
    .array(
      z.object({
        medicineName: z.string().trim().min(1),
        strength: z.string().trim().optional().default(""),
      }),
    )
    .min(1),
});

router.get("/patients/:patientId/prescriptions", requireAuth, (req, res) => {
  const prescriptions = listPrescriptions(String(req.params.patientId));
  res.status(200).json({ prescriptions });
});

router.post("/prescriptions/safety-check", requireAuth, requireRole("doctor"), (req, res, next) => {
  try {
    const input = safetyCheckSchema.parse(req.body);
    const patient = listPatientProfiles().find(p => p.id === input.patientId);
    if (!patient) throw new HttpError(404, "Patient profile not found.");

    const activeMedicines = listDoses(input.patientId).map(d => `${d.medicineName} ${d.strength}`);
    const report = evaluatePrescriptionSafety(patient, activeMedicines, input.medicines);
    res.status(200).json(report);
  } catch (err) {
    next(err);
  }
});

router.post("/prescriptions", requireAuth, requireRole("doctor"), (req, res, next) => {
  try {
    const input = approveSchema.parse(req.body);
    const db = getDb();

    const docRow = (
      db.prepare("SELECT * FROM doctors WHERE id = ?").get(input.doctorId) ??
      db.prepare("SELECT * FROM doctors LIMIT 1").get()
    ) as Record<string, unknown> | undefined;

    const patientRow = db
      .prepare("SELECT id FROM patient_profiles WHERE id = ?")
      .get(input.patientId);

    if (!docRow || !patientRow) {
      throw new HttpError(400, "Valid doctor and patient profile are required.");
    }

    const today = clinicToday();
    const nowIso = new Date().toISOString();
    const nowMs = Date.now();
    const rxId = `rx-${nowMs}`;

    const medicines = input.medicines.map((item, idx) => ({
      ...item,
      id: item.id || `rxi-${nowMs}-${idx}`,
      instructions: item.instructions || "Take as directed by clinician.",
    }));

    const result = withTransaction(() => {
      db.prepare(`
        INSERT INTO prescriptions (
          id, patient_id, doctor_id, doctor_name, department, date, status,
          medicines_json, clinician_notes, source, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'approved', ?, ?, ?, ?)
      `).run(
        rxId,
        input.patientId,
        String(docRow.id),
        String(docRow.name),
        String(docRow.department),
        today,
        JSON.stringify(medicines),
        input.clinicianNotes,
        input.source,
        nowIso,
      );

      const insertDose = db.prepare(`
        INSERT INTO medicine_doses (
          id, patient_id, prescription_id, medicine_name, strength, dosage,
          timing_slot, scheduled_time, duration_days, day_number, status,
          alarm_enabled, appearance_json, instructions, regional_instruction_json, prescribed_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'pending', 1, ?, ?, ?, ?)
      `);

      const createdDoses: MedicineDose[] = medicines.map((item, idx) => {
        const doseId = `dose-${nowMs}-${idx}`;
        const appearance = {
          shape: idx % 2 === 0 ? ("oval" as const) : ("round" as const),
          color: "#e6f2f1",
          accentColor: "#28595a",
          description: "Illustrative tablet icon — confirm bottle/strip label",
          illustrative: true as const,
        };
        const regionalInstruction = {
          en: `Take ${item.dosage} of ${item.medicineName} ${item.strength}. ${item.instructions}`,
          hi: `${item.medicineName} ${item.strength} की ${item.dosage} लें। ${item.instructions}`,
          mr: `${item.medicineName} ${item.strength} ची ${item.dosage} घ्या. ${item.instructions}`,
          gu: `${item.medicineName} ${item.strength} ની ${item.dosage} લો. ${item.instructions}`,
          bho: `${item.medicineName} ${item.strength} के ${item.dosage} खाईं।`,
          pa: `${item.medicineName} ${item.strength} ਦੀ ${item.dosage} ਲਓ।`,
        };

        insertDose.run(
          doseId,
          input.patientId,
          rxId,
          item.medicineName,
          item.strength,
          item.dosage,
          item.timingSlot,
          item.scheduledTime,
          item.durationDays,
          JSON.stringify(appearance),
          item.instructions,
          JSON.stringify(regionalInstruction),
          String(docRow.name),
        );

        return {
          id: doseId,
          patientId: input.patientId,
          prescriptionId: rxId,
          medicineName: item.medicineName,
          strength: item.strength,
          dosage: item.dosage,
          timingSlot: item.timingSlot,
          scheduledTime: item.scheduledTime,
          durationDays: item.durationDays,
          dayNumber: 1,
          status: "pending",
          alarmEnabled: true,
          appearance,
          instructions: item.instructions,
          regionalInstruction,
          prescribedBy: String(docRow.name),
        };
      });

      const histId = `hist-${nowMs}`;
      const histTitle = `Prescription Approved (${medicines.length} item${medicines.length === 1 ? "" : "s"})`;
      const histSummary = medicines.map(m => `${m.medicineName} ${m.strength} (${m.frequency})`).join(", ");
      const histDetails = input.clinicianNotes || "Clinician-approved prescription added to patient alarm schedule.";

      db.prepare(`
        INSERT INTO history_records (
          id, patient_id, kind, date, title, doctor_name, department,
          summary, details, source, approved_for_patient, prescription_id, created_at
        ) VALUES (?, ?, 'prescription', ?, ?, ?, ?, ?, ?, 'doctor-confirmed', 1, ?, ?)
      `).run(
        histId,
        input.patientId,
        today,
        histTitle,
        String(docRow.name),
        String(docRow.department),
        histSummary,
        histDetails,
        rxId,
        nowIso,
      );

      const notifId = `notif-${nowMs}`;
      const notifTitle = `New prescription approved by ${docRow.name}`;
      const notifMsg = `${medicines.map(m => `${m.medicineName} ${m.strength}`).join(", ")} added to Medicine Alarms.`;
      const regionalPreview = {
        en: `${docRow.name} approved your prescription and updated your medicine schedule.`,
        hi: `${docRow.name} ने आपका नया पर्चा मंजूर किया है और दवा अलार्म अपडेट हो गया है।`,
        mr: `${docRow.name} यांनी तुमचे नवीन प्रिस्क्रिप्शन मंजूर केले आहे.`,
        gu: `${docRow.name} એ તમારું નવું પ્રિસ્ક્રિપ્શન મંજૂર કર્યું છે.`,
        bho: `${docRow.name} राउर नया पर्चा मंजूर कइले बानी।`,
        pa: `${docRow.name} ਨੇ ਤੁਹਾਡਾ ਨਵਾਂ ਨੁਸਖ਼ਾ ਮਨਜ਼ੂਰ ਕੀਤਾ ਹੈ।`,
      };

      db.prepare(`
        INSERT INTO notifications (
          id, patient_id, category, kind, title, message, regional_preview_json,
          timestamp_label, read, action_label, action_href, created_at
        ) VALUES (?, ?, 'medicines', 'prescription', ?, ?, ?, 'Just now', 0, 'Open Medicine Alarms', '/services/medicine-alarm', ?)
      `).run(
        notifId,
        input.patientId,
        notifTitle,
        notifMsg,
        JSON.stringify(regionalPreview),
        nowIso,
      );

      return {
        prescription: {
          id: rxId,
          patientId: input.patientId,
          doctorId: String(docRow.id),
          doctorName: String(docRow.name),
          department: String(docRow.department),
          date: today,
          status: "approved" as const,
          medicines,
          clinicianNotes: input.clinicianNotes,
          source: input.source,
        },
        doses: createdDoses,
        historyItem: {
          id: histId,
          patientId: input.patientId,
          kind: "prescription" as const,
          date: today,
          title: histTitle,
          doctorName: String(docRow.name),
          department: String(docRow.department),
          summary: histSummary,
          details: histDetails,
          source: "doctor-confirmed" as const,
          approvedForPatient: true,
          prescriptionId: rxId,
        },
        notification: {
          id: notifId,
          patientId: input.patientId,
          category: "medicines" as const,
          kind: "prescription" as const,
          title: notifTitle,
          message: notifMsg,
          regionalPreview,
          timestamp: "Just now",
          read: false,
          actionLabel: "Open Medicine Alarms",
          actionHref: "/services/medicine-alarm",
        },
      };
    });

    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
