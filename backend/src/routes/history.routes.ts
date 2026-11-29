import { Router } from "express";
import { z } from "zod";
import { getDb } from "../db/connection.js";
import { listHistory } from "../db/queries.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";
import { clinicToday } from "../utils/crypto.js";

const router = Router();

const symptomSchema = z.object({
  summary: z.string().trim().min(2, "Describe how you are feeling.").max(500),
});

router.get("/patients/:patientId/history", requireAuth, (req, res) => {
  const history = listHistory(String(req.params.patientId));
  res.status(200).json({ history });
});

router.post("/patients/:patientId/history/symptoms", requireAuth, (req, res, next) => {
  try {
    const patientId = String(req.params.patientId);
    const { summary } = symptomSchema.parse(req.body);
    const db = getDb();

    const patient = db.prepare("SELECT id FROM patient_profiles WHERE id = ?").get(patientId);
    if (!patient) throw new HttpError(404, "Patient profile not found.");

    const id = `hist-pat-${Date.now()}`;
    const date = clinicToday();
    const title = "Patient-Reported Symptom Update";
    const details =
      "Added by patient/caregiver. Marked separate from doctor-confirmed clinical notes until clinician review.";

    db.prepare(`
      INSERT INTO history_records (
        id, patient_id, kind, date, title, doctor_name, department,
        summary, details, source, approved_for_patient, prescription_id, created_at
      ) VALUES (?, ?, 'patient-update', ?, ?, NULL, NULL, ?, ?, 'patient-reported', 1, NULL, ?)
    `).run(id, patientId, date, title, summary, details, new Date().toISOString());

    res.status(201).json({
      record: {
        id,
        patientId,
        kind: "patient-update",
        date,
        title,
        summary,
        details,
        source: "patient-reported",
        approvedForPatient: true,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
