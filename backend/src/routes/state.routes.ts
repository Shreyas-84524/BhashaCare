import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { getDb } from "../db/connection.js";
import { getUserPreferences, getWorkspaceState } from "../db/queries.js";
import { seedDatabase } from "../db/seed.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";

const router = Router();

const preferencesSchema = z.object({
  language: z.enum(["en", "hi", "mr", "gu", "bho", "pa"]).optional(),
  activePatientId: z.string().min(1).optional(),
  activeDoctorId: z.string().min(1).optional(),
  alarmPrefs: z
    .object({
      sound: z.enum(["soft-chime", "classic-bell", "gentle-pulse"]).optional(),
      language: z.enum(["en", "hi", "mr", "gu", "bho", "pa"]).optional(),
      snoozeMinutes: z.number().int().min(1).max(60).optional(),
    })
    .optional(),
  notificationPrefs: z
    .object({
      inApp: z.boolean().optional(),
      browser: z.boolean().optional(),
      whatsapp: z.boolean().optional(),
      spokenAlerts: z.boolean().optional(),
    })
    .optional(),
});

router.get("/workspace", requireAuth, (req: AuthenticatedRequest, res) => {
  const workspace = getWorkspaceState(req.user!);
  res.status(200).json(workspace);
});

router.patch("/preferences", requireAuth, (req: AuthenticatedRequest, res, next) => {
  try {
    const input = preferencesSchema.parse(req.body);
    const user = req.user!;
    const current = getUserPreferences(user);

    const nextLanguage = input.language ?? current.language;
    const nextAlarmPrefs = {
      ...current.alarmPrefs,
      ...(input.alarmPrefs ?? {}),
      ...(input.language && !input.alarmPrefs?.language ? { language: input.language } : {}),
    };
    const nextNotifPrefs = {
      ...current.notificationPrefs,
      ...(input.notificationPrefs ?? {}),
    };
    const nextPatientId = input.activePatientId ?? current.activePatientId;
    const nextDoctorId = input.activeDoctorId ?? current.activeDoctorId;
    const nowIso = new Date().toISOString();

    const db = getDb();
    db.prepare(`
      INSERT INTO user_preferences (
        user_id, language, alarm_prefs_json, notification_prefs_json,
        active_patient_id, active_doctor_id, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        language = excluded.language,
        alarm_prefs_json = excluded.alarm_prefs_json,
        notification_prefs_json = excluded.notification_prefs_json,
        active_patient_id = excluded.active_patient_id,
        active_doctor_id = excluded.active_doctor_id,
        updated_at = excluded.updated_at
    `).run(
      user.id,
      nextLanguage,
      JSON.stringify(nextAlarmPrefs),
      JSON.stringify(nextNotifPrefs),
      nextPatientId,
      nextDoctorId,
      nowIso,
    );

    res.status(200).json({
      language: nextLanguage,
      alarmPrefs: nextAlarmPrefs,
      notificationPrefs: nextNotifPrefs,
      activePatientId: nextPatientId,
      activeDoctorId: nextDoctorId,
    });
  } catch (err) {
    next(err);
  }
});

router.post("/demo/reset", requireAuth, (req: AuthenticatedRequest, res) => {
  if (!env.demoMode) {
    res.status(403).json({ error: "Demo reset is disabled outside demo mode." });
    return;
  }
  seedDatabase({ reset: true });
  const workspace = getWorkspaceState(req.user!);
  res.status(200).json(workspace);
});

export default router;
