import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { getDb } from "../db/connection.js";
import type { SessionUser, UserRole } from "../types/domain.js";

export const AUTH_COOKIE_NAME = "bhashacare_token";

export interface AuthenticatedRequest extends Request {
  user?: SessionUser;
}

export function signSessionToken(user: SessionUser): string {
  return jwt.sign(
    {
      sub: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      patientProfileId: user.patientProfileId,
      doctorId: user.doctorId,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn as jwt.SignOptions["expiresIn"] },
  );
}

export function setAuthCookie(res: Response, token: string): void {
  const isCrossSite = env.isProduction || Boolean(process.env.VERCEL);
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isCrossSite,
    sameSite: isCrossSite ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  });
}

export function clearAuthCookie(res: Response): void {
  const isCrossSite = env.isProduction || Boolean(process.env.VERCEL);
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: isCrossSite,
    sameSite: isCrossSite ? "none" : "lax",
    path: "/",
  });
}

export function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  return typeof cookieToken === "string" && cookieToken.length > 0 ? cookieToken : null;
}

export function verifyTokenToUser(token: string): SessionUser | null {
  try {
    const decoded = jwt.verify(token, env.jwtSecret) as jwt.JwtPayload & {
      sub?: string;
      name?: string;
      email?: string;
      role?: UserRole;
      patientProfileId?: string;
      doctorId?: string;
    };
    if (!decoded.sub || !decoded.email || !decoded.role) return null;

    // Confirm user still exists in DB (guards against stale token after DB reset)
    const db = getDb();
    const row = db
      .prepare("SELECT id, name, email, role, patient_profile_id, doctor_id FROM users WHERE id = ?")
      .get(decoded.sub) as
      | {
          id: string;
          name: string;
          email: string;
          role: UserRole;
          patient_profile_id: string | null;
          doctor_id: string | null;
        }
      | undefined;

    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      patientProfileId: row.patient_profile_id ?? undefined,
      doctorId: row.doctor_id ?? undefined,
    };
  } catch {
    return null;
  }
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractToken(req);
  if (!token) {
    res.status(401).json({ error: "Authentication required. Please sign in." });
    return;
  }
  const user = verifyTokenToUser(token);
  if (!user) {
    res.status(401).json({ error: "Session expired or invalid. Please sign in again." });
    return;
  }
  req.user = user;
  next();
}

export function requireRole(role: UserRole) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    if (req.user.role !== role) {
      res.status(403).json({ error: `Access denied. This endpoint requires the ${role} role.` });
      return;
    }
    next();
  };
}
