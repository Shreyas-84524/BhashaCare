import { createHash } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { getDb, withTransaction } from "../db/connection.js";
import { DEMO_ACCOUNTS } from "../db/seed.js";
import {
  clearAuthCookie,
  extractToken,
  setAuthCookie,
  signSessionToken,
  verifyTokenToUser,
} from "../middleware/auth.js";
import type { SessionUser } from "../types/domain.js";
import { hashPassword, verifyPassword } from "../utils/crypto.js";

const router = Router();

const signUpSchema = z.object({
  name: z.string().trim().min(1, "Enter your full name.").max(100),
  email: z.string().trim().email("Enter a valid email address.").max(254).transform(v => v.toLowerCase()),
  password: z.string().min(8, "Password must be at least 8 characters.").max(128),
  role: z.enum(["patient", "doctor"]).default("patient"),
});

const signInSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(254).transform(v => v.toLowerCase()),
  password: z.string().min(1, "Enter your password.").max(128),
});

const demoSignInSchema = z.object({
  role: z.enum(["patient", "doctor"]).optional(),
  email: z.string().trim().email().optional(),
});

function buildSessionUser(row: Record<string, unknown>): SessionUser {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    role: String(row.role) as SessionUser["role"],
    patientProfileId: row.patient_profile_id ? String(row.patient_profile_id) : undefined,
    doctorId: row.doctor_id ? String(row.doctor_id) : undefined,
  };
}

function handleSignUp(body: unknown) {
  const input = signUpSchema.parse(body);
  const db = getDb();

  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(input.email);
  if (existing) {
    return { status: 409 as const, body: { error: "An account with this email already exists. Try signing in." } };
  }

  const hashSuffix = createHash("sha256").update(input.email).digest("hex").slice(0, 10);
  const userId = `user-${hashSuffix}`;
  const nowIso = new Date().toISOString();

  // Link newly registered users to a clinical profile/doctor workspace so the full demo works immediately
  const patientProfileId = input.role === "patient" ? "pat-asha" : null;
  const doctorId = input.role === "doctor" ? "doc-kulkarni" : null;

  withTransaction(() => {
    db.prepare(`
      INSERT INTO users (id, name, email, password_hash, role, patient_profile_id, doctor_id, is_demo, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
    `).run(
      userId,
      input.name,
      input.email,
      hashPassword(input.password),
      input.role,
      patientProfileId,
      doctorId,
      nowIso,
    );

    db.prepare(`
      INSERT OR IGNORE INTO user_preferences (
        user_id, language, alarm_prefs_json, notification_prefs_json,
        active_patient_id, active_doctor_id, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      userId,
      input.role === "doctor" ? "en" : "hi",
      JSON.stringify({ sound: "soft-chime", language: input.role === "doctor" ? "en" : "hi", snoozeMinutes: 10 }),
      JSON.stringify({ inApp: true, browser: false, whatsapp: false, spokenAlerts: true }),
      "pat-asha",
      "doc-kulkarni",
      nowIso,
    );
  });

  const user: SessionUser = {
    id: userId,
    name: input.name,
    email: input.email,
    role: input.role,
    patientProfileId: patientProfileId ?? undefined,
    doctorId: doctorId ?? undefined,
  };
  return { status: 201 as const, user };
}

function handleSignIn(body: unknown) {
  const input = signInSchema.parse(body);
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM users WHERE email = ?")
    .get(input.email) as Record<string, unknown> | undefined;

  if (!row || !verifyPassword(input.password, String(row.password_hash))) {
    return { status: 401 as const, body: { error: "Incorrect email or password." } };
  }

  return { status: 200 as const, user: buildSessionUser(row) };
}

// Unified /api/auth handler supporting existing frontend { mode: "signup" | "signin" }
router.post("/", (req, res, next) => {
  try {
    const mode = req.body?.mode;
    if (mode === "signup") {
      const result = handleSignUp(req.body);
      if ("body" in result) {
        res.status(result.status).json(result.body);
        return;
      }
      const token = signSessionToken(result.user);
      setAuthCookie(res, token);
      res.status(201).json({ user: result.user, token });
      return;
    }
    if (mode === "signin") {
      const result = handleSignIn(req.body);
      if ("body" in result) {
        res.status(result.status).json(result.body);
        return;
      }
      const token = signSessionToken(result.user);
      setAuthCookie(res, token);
      res.status(200).json({ user: result.user, token });
      return;
    }
    res.status(400).json({ error: "Unsupported authentication request." });
  } catch (err) {
    next(err);
  }
});

router.post("/signup", (req, res, next) => {
  try {
    const result = handleSignUp(req.body);
    if ("body" in result) {
      res.status(result.status).json(result.body);
      return;
    }
    const token = signSessionToken(result.user);
    setAuthCookie(res, token);
    res.status(201).json({ user: result.user, token });
  } catch (err) {
    next(err);
  }
});

router.post("/signin", (req, res, next) => {
  try {
    const result = handleSignIn(req.body);
    if ("body" in result) {
      res.status(result.status).json(result.body);
      return;
    }
    const token = signSessionToken(result.user);
    setAuthCookie(res, token);
    res.status(200).json({ user: result.user, token });
  } catch (err) {
    next(err);
  }
});

// Real backend authentication for hackathon 1-click demo buttons (only active in DEMO_MODE)
router.post("/demo", (req, res, next) => {
  try {
    if (!env.demoMode) {
      res.status(403).json({ error: "Demo login is disabled in production mode." });
      return;
    }
    const input = demoSignInSchema.parse(req.body ?? {});
    const targetEmail =
      input.email ??
      (input.role === "doctor" ? "doctor@bhashacare.demo" : "asha@bhashacare.demo");

    const db = getDb();
    const row = db
      .prepare("SELECT * FROM users WHERE email = ? AND is_demo = 1")
      .get(targetEmail) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: "Demo account not found. Run database seed first." });
      return;
    }

    const user = buildSessionUser(row);
    const token = signSessionToken(user);
    setAuthCookie(res, token);
    res.status(200).json({ user, token, demoMode: true });
  } catch (err) {
    next(err);
  }
});

router.get("/demo-accounts", (_req, res) => {
  if (!env.demoMode) {
    res.status(200).json({ demoMode: false, accounts: [] });
    return;
  }
  res.status(200).json({
    demoMode: true,
    accounts: DEMO_ACCOUNTS.map(a => ({
      name: a.name,
      email: a.email,
      password: a.password,
      role: a.role,
    })),
  });
});

router.post("/signout", (_req, res) => {
  clearAuthCookie(res);
  res.status(200).json({ ok: true });
});

router.get("/me", (req, res) => {
  const token = extractToken(req);
  if (!token) {
    res.status(200).json({ user: null, demoMode: env.demoMode });
    return;
  }
  const user = verifyTokenToUser(token);
  if (!user) {
    clearAuthCookie(res);
    res.status(200).json({ user: null, demoMode: env.demoMode });
    return;
  }
  res.status(200).json({ user, demoMode: env.demoMode });
});

export default router;
