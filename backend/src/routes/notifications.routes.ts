import { Router } from "express";
import { z } from "zod";
import { getDb } from "../db/connection.js";
import { listNotifications } from "../db/queries.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";

const router = Router();

const simulateSchema = z.object({
  kind: z.enum(["missed", "caregiver", "upcoming"]).default("upcoming"),
});

router.get("/patients/:patientId/notifications", requireAuth, (req, res) => {
  const notifications = listNotifications(String(req.params.patientId));
  res.status(200).json({ notifications });
});

router.patch("/notifications/:id/read", requireAuth, (req, res, next) => {
  try {
    const id = String(req.params.id);
    const db = getDb();
    const target = db
      .prepare("SELECT patient_id FROM notifications WHERE id = ?")
      .get(id) as { patient_id?: string } | undefined;

    if (!target) throw new HttpError(404, "Notification not found.");
    db.prepare("UPDATE notifications SET read = 1 WHERE id = ?").run(id);

    const unreadCount = (
      db
        .prepare("SELECT COUNT(*) as cnt FROM notifications WHERE patient_id = ? AND read = 0")
        .get(String(target.patient_id)) as { cnt: number }
    ).cnt;

    res.status(200).json({ id, read: true, unreadCount });
  } catch (err) {
    next(err);
  }
});

router.post("/patients/:patientId/notifications/read-all", requireAuth, (req, res) => {
  const patientId = String(req.params.patientId);
  const db = getDb();
  db.prepare("UPDATE notifications SET read = 1 WHERE patient_id = ?").run(patientId);
  res.status(200).json({ ok: true, unreadCount: 0 });
});

router.post("/patients/:patientId/notifications/simulate", requireAuth, (req, res, next) => {
  try {
    const patientId = String(req.params.patientId);
    const { kind } = simulateSchema.parse(req.body ?? {});
    const db = getDb();

    const id = `notif-${Date.now()}`;
    const nowIso = new Date().toISOString();

    const payload =
      kind === "missed"
        ? {
            category: "medicines",
            kind: "missed",
            title: "Simulated: Missed afternoon tablet reminder",
            message: "Amlodipine 5 mg scheduled for 13:30 has not been logged yet.",
            regionalPreview: {
              en: "Reminder: You have not logged your 1:30 PM Amlodipine 5 mg dose.",
              hi: "याद दिला दें: दोपहर 1:30 बजे की एम्लोडिपिन 5 मिलीग्राम अभी तक दर्ज नहीं हुई है।",
              mr: "आठवण: दुपारी 1:30 ची अमलोडिपिन 5 मिलीग्रॅम अजून नोंदवली नाही.",
              gu: "યાદ: બપોરે 1:30 ની એમ્લોડિપિન 5 મિગ્રા હજી નોંધાઈ નથી.",
              bho: "याद राखीं: दुपहर 1:30 बजे वाली एम्लोडिपिन 5 एमजी अभी दर्ज नइखे भइल।",
              pa: "ਯਾਦ: ਦੁਪਹਿਰ 1:30 ਵਜੇ ਦੀ ਐਮਲੋਡੀਪਿਨ 5 ਮਿਲੀਗ੍ਰਾਮ ਹਾਲੇ ਦਰਜ ਨਹੀਂ ਹੋਈ।",
            },
            actionLabel: "Open Medicine Alarms",
            actionHref: "/services/medicine-alarm",
          }
        : kind === "caregiver"
          ? {
              category: "follow-up",
              kind: "caregiver",
              title: "Simulated: Caregiver escalation check-in",
              message: "Family caregiver notified to help verify evening medication routine.",
              regionalPreview: {
                en: "Caregiver check-in sent regarding evening medication adherence.",
                hi: "शाम की दवा सुनिश्चित करने के लिए परिवार के सदस्य को संदेश भेजा गया।",
                mr: "संध्याकाळच्या औषधासाठी काळजीवाहकांना संदेश पाठवला.",
                gu: "સાંજની દવા માટે પરિવારજનને સંદેશ મોકલ્યો.",
                bho: "साँझ के दवाई खातिर परिवार के सदस्य के संदेश भेजल गइल।",
                pa: "ਸ਼ਾਮ ਦੀ ਦਵਾਈ ਲਈ ਪਰਿਵਾਰਕ ਮੈਂਬਰ ਨੂੰ ਸੁਨੇਹਾ ਭੇਜਿਆ ਗਿਆ।",
              },
              actionLabel: "Review Preferences",
              actionHref: "/services/medicine-notifications#prefs",
            }
          : {
              category: "medicines",
              kind: "upcoming",
              title: "Simulated: Upcoming evening dose in 15 mins",
              message: "Atorvastatin 10 mg (1 tablet) is coming up at 19:00.",
              regionalPreview: {
                en: "Upcoming reminder: Atorvastatin 10 mg is due in 15 minutes.",
                hi: "आगामी अलार्म: 15 मिनट में एटोरवास्टेटिन 10 मिलीग्राम लेने का समय है।",
                mr: "पुढील रिमाइंडर: 15 मिनिटांत अ‍ॅटोर्वास्टॅटिन 10 मिलीग्रॅम घ्यायची आहे.",
                gu: "આગળનું રિમાઇન્ડર: 15 મિનિટમાં એટોર્વાસ્ટેટિન 10 મિગ્રા લેવાની છે.",
                bho: "अगिला अलार्म: 15 मिनट में एटोरवास्टेटिन 10 एमजी लेवे के बा।",
                pa: "ਅਗਲਾ ਰਿਮਾਈਂਡਰ: 15 ਮਿੰਟਾਂ ਵਿੱਚ ਐਟੋਰਵਾਸਟੈਟਿਨ 10 ਮਿਲੀਗ੍ਰਾਮ ਲੈਣੀ ਹੈ।",
              },
              actionLabel: "Open Alarms",
              actionHref: "/services/medicine-alarm",
            };

    db.prepare(`
      INSERT INTO notifications (
        id, patient_id, category, kind, title, message, regional_preview_json,
        timestamp_label, read, action_label, action_href, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Just now', 0, ?, ?, ?)
    `).run(
      id,
      patientId,
      payload.category,
      payload.kind,
      payload.title,
      payload.message,
      JSON.stringify(payload.regionalPreview),
      payload.actionLabel,
      payload.actionHref,
      nowIso,
    );

    res.status(201).json({
      notification: {
        id,
        patientId,
        category: payload.category,
        kind: payload.kind,
        title: payload.title,
        message: payload.message,
        regionalPreview: payload.regionalPreview,
        timestamp: "Just now",
        read: false,
        actionLabel: payload.actionLabel,
        actionHref: payload.actionHref,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
