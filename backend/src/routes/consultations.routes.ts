import { Router } from "express";
import { z } from "zod";
import { getDb } from "../db/connection.js";
import { listConsultations } from "../db/queries.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";
import { clinicTimeNow } from "../utils/crypto.js";

const router = Router();

const patchConsultationSchema = z.object({
  queueStatus: z.enum(["waiting", "in-progress", "completed"]).optional(),
  doctorNotes: z.string().max(4000).optional(),
});

const addMessageSchema = z.object({
  speaker: z.enum(["patient", "doctor"]),
  originalText: z.string().trim().min(1).max(2000),
  originalLang: z.enum(["en", "hi", "mr", "gu", "bho", "pa"]),
  translatedText: z.string().trim().min(1).max(2000),
  targetLang: z.enum(["en", "hi", "mr", "gu", "bho", "pa"]),
  uncertain: z.boolean().optional().default(false),
});

router.get("/consultations", requireAuth, requireRole("doctor"), (_req, res) => {
  res.status(200).json({ consultations: listConsultations() });
});

router.patch("/consultations/:id", requireAuth, requireRole("doctor"), (req, res, next) => {
  try {
    const id = String(req.params.id);
    const input = patchConsultationSchema.parse(req.body);
    const db = getDb();

    const row = db
      .prepare("SELECT * FROM consultations WHERE id = ?")
      .get(id) as Record<string, unknown> | undefined;

    if (!row) throw new HttpError(404, "Consultation not found.");

    const nextStatus = input.queueStatus ?? String(row.queue_status);
    const nextNotes = input.doctorNotes ?? String(row.doctor_notes);
    const timeline: string[] = JSON.parse(String(row.timeline_json));

    if (input.queueStatus && input.queueStatus !== String(row.queue_status)) {
      timeline.push(`${clinicTimeNow()} Consultation marked ${input.queueStatus}`);
    }

    db.prepare("UPDATE consultations SET queue_status = ?, doctor_notes = ?, timeline_json = ? WHERE id = ?").run(
      nextStatus,
      nextNotes,
      JSON.stringify(timeline),
      id,
    );

    const updated = listConsultations().find(c => c.id === id);
    res.status(200).json({ consultation: updated });
  } catch (err) {
    next(err);
  }
});

router.post("/consultations/:id/messages", requireAuth, requireRole("doctor"), (req, res, next) => {
  try {
    const consultationId = String(req.params.id);
    const input = addMessageSchema.parse(req.body);
    const db = getDb();

    const exists = db.prepare("SELECT id FROM consultations WHERE id = ?").get(consultationId);
    if (!exists) throw new HttpError(404, "Consultation not found.");

    const msgId = `msg-${Date.now()}`;
    const timestamp = clinicTimeNow();

    db.prepare(`
      INSERT INTO consultation_messages (
        id, consultation_id, speaker, original_text, original_lang,
        translated_text, target_lang, uncertain, timestamp_label, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      msgId,
      consultationId,
      input.speaker,
      input.originalText,
      input.originalLang,
      input.translatedText,
      input.targetLang,
      input.uncertain ? 1 : 0,
      timestamp,
      new Date().toISOString(),
    );

    res.status(201).json({
      message: {
        id: msgId,
        speaker: input.speaker,
        originalText: input.originalText,
        originalLang: input.originalLang,
        translatedText: input.translatedText,
        targetLang: input.targetLang,
        uncertain: input.uncertain,
        timestamp,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
