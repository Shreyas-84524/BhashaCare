import type { UserRole } from "@/lib/types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type AuthUser = { id?: string; name: string; email: string; role: UserRole };
export type SignUpInput = { name: string; email: string; password: string; role: UserRole };
export type SignInInput = { email: string; password: string };

export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

export function parseRole(value: unknown): UserRole {
  return value === "doctor" ? "doctor" : "patient";
}

export function parseSignUp(value: unknown): SignUpInput | null {
  if (!value || typeof value !== "object") return null;
  const { name, email, password, role } = value as Record<string, unknown>;
  if (typeof name !== "string" || !name.trim() || name.trim().length > 100) return null;
  if (typeof email !== "string" || email.trim().length > 254 || !EMAIL_RE.test(email.trim())) return null;
  if (typeof password !== "string" || password.length < 8 || password.length > 128) return null;
  return { name: name.trim(), email: normalizeEmail(email), password, role: parseRole(role) };
}

export function parseSignIn(value: unknown): SignInInput | null {
  if (!value || typeof value !== "object") return null;
  const { email, password } = value as Record<string, unknown>;
  if (typeof email !== "string" || email.trim().length > 254 || !EMAIL_RE.test(email.trim())) return null;
  if (typeof password !== "string" || !password || password.length > 128) return null;
  return { email: normalizeEmail(email), password };
}
