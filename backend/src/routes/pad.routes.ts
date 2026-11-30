import { Router } from "express";
import { z } from "zod";
import { getDb } from "../db/connection.js";
import { listPadDrafts } from "../db/queries.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";
import { clinicTimeNow } from "../utils/crypto.js";

const router = Router();

const createDraftSchema = z.object({
  patientId: z.string().min(1),
  doctorId: z.string().min(1),
  imageDataUrl: z.string().default(""),
  uploadedImageUrl: z.string().optional(),
  notes: z.string().max(4000).default(""),
  extracted: z.array(z.any()).default([]),
});

router.get("/pad-drafts", requireAuth, requireRole("doctor"), (_req, res) => {
  res.status(200).json({ padDrafts: listPadDrafts() });
});

router.post("/pad-drafts", requireAuth, requireRole("doctor"), (req, res, next) => {
  try {
    const input = createDraftSchema.parse(req.body);
    const db = getDb();
    const id = `pad-${Date.now()}`;
    const updatedAt = clinicTimeNow();

    db.prepare(`
      INSERT INTO pad_drafts (
        id, patient_id, doctor_id, updated_at, image_data_url,
        uploaded_image_url, notes, extracted_json, confirmed, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
    `).run(
      id,
      input.patientId,
      input.doctorId,
      updatedAt,
      input.imageDataUrl,
      input.uploadedImageUrl ?? null,
      input.notes,
      JSON.stringify(input.extracted),
      new Date().toISOString(),
    );

    res.status(201).json({
      draft: {
        id,
        patientId: input.patientId,
        doctorId: input.doctorId,
        updatedAt,
        imageDataUrl: input.imageDataUrl,
        uploadedImageUrl: input.uploadedImageUrl,
        notes: input.notes,
        extracted: input.extracted,
        confirmed: false,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.delete("/pad-drafts/:id", requireAuth, requireRole("doctor"), (req, res, next) => {
  try {
    const id = String(req.params.id);
    const db = getDb();
    const info = db.prepare("DELETE FROM pad_drafts WHERE id = ?").run(id);
    if (info.changes === 0) throw new HttpError(404, "Pad draft not found.");
    res.status(200).json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});

export default router;
