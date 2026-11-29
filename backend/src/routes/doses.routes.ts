import { Router } from "express";
import { z } from "zod";
import { getDb, withTransaction } from "../db/connection.js";
import { listAlarmHistory, listDoses } from "../db/queries.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";
import { clinicTimeNow, clinicToday } from "../utils/crypto.js";

const router = Router();

const statusSchema = z.object({
  status: z.enum(["taken", "pending", "snoozed", "skipped"]),
  viaVoice: z.boolean().optional().default(false),
});

const alarmToggleSchema = z.object({
  alarmEnabled: z.boolean(),
});

router.get("/patients/:patientId/doses", requireAuth, (req, res) => {
  const doses = listDoses(String(req.params.patientId));
  res.status(200).json({ doses });
});

router.get("/patients/:patientId/alarm-history", requireAuth, (req, res) => {
  const alarmHistory = listAlarmHistory(String(req.params.patientId));
  res.status(200).json({ alarmHistory });
});

router.patch("/doses/:doseId/status", requireAuth, (req, res, next) => {
  try {
    const doseId = String(req.params.doseId);
    const { status, viaVoice } = statusSchema.parse(req.body);
    const db = getDb();

    const target = db
      .prepare("SELECT * FROM medicine_doses WHERE id = ?")
      .get(doseId) as Record<string, unknown> | undefined;

    if (!target) throw new HttpError(404, "Dose not found.");

    const actedAt = `${clinicToday()} ${clinicTimeNow()}`;
    const historyId = `ah-${Date.now()}`;

    withTransaction(() => {
      db.prepare("UPDATE medicine_doses SET status = ? WHERE id = ?").run(status, doseId);
      db.prepare(`
        INSERT INTO alarm_history (id, dose_id, patient_id, medicine_name, scheduled_time, action, acted_at, via_voice)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        historyId,
        doseId,
        String(target.patient_id),
        `${target.medicine_name} ${target.strength}`,
        String(target.scheduled_time),
        status,
        actedAt,
        viaVoice ? 1 : 0,
      );
    });

    const updatedDose = listDoses(String(target.patient_id)).find(d => d.id === doseId);
    const entry = {
      id: historyId,
      doseId,
      medicineName: `${target.medicine_name} ${target.strength}`,
      scheduledTime: String(target.scheduled_time),
      action: status,
      actedAt,
      viaVoice,
    };

    res.status(200).json({ dose: updatedDose, alarmHistoryEntry: entry });
  } catch (err) {
    next(err);
  }
});

router.patch("/doses/:doseId/alarm", requireAuth, (req, res, next) => {
  try {
    const doseId = String(req.params.doseId);
    const { alarmEnabled } = alarmToggleSchema.parse(req.body);
    const db = getDb();

    const info = db
      .prepare("UPDATE medicine_doses SET alarm_enabled = ? WHERE id = ?")
      .run(alarmEnabled ? 1 : 0, doseId);

    if (info.changes === 0) throw new HttpError(404, "Dose not found.");
    res.status(200).json({ id: doseId, alarmEnabled });
  } catch (err) {
    next(err);
  }
});

export default router;
