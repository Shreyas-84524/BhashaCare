import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { getDb } from "../db/connection.js";
import { requireAuth } from "../middleware/auth.js";
import { clinicToday } from "../utils/crypto.js";

const router = Router();

const publicAppointmentSchema = z.object({
  name: z.string().trim().min(1, "Enter your full name.").max(100),
  email: z.string().trim().email("Enter a valid email address.").max(254),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date (YYYY-MM-DD).")
    .refine(val => val >= clinicToday(), "Enter today’s date or a future date."),
});

router.post("/", (req, res, next) => {
  try {
    const input = publicAppointmentSchema.parse(req.body);
    const parsedDate = new Date(input.date + "T00:00:00Z");
    if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== input.date) {
      res.status(400).json({ error: "Enter a valid appointment date." });
      return;
    }

    const id = randomUUID();
    const reference = randomUUID();
    const db = getDb();
    db.prepare(`
      INSERT INTO public_appointments (id, reference, name, email, date, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, reference, input.name, input.email, input.date, new Date().toISOString());

    res.status(201).json({ reference });
  } catch (err) {
    next(err);
  }
});

router.get("/", requireAuth, (_req, res) => {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM public_appointments ORDER BY created_at DESC LIMIT 50")
    .all();
  res.status(200).json({ appointments: rows });
});

export default router;
