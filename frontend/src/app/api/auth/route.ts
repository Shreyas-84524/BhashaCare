import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseSignIn, parseSignUp } from "@/lib/auth";
import type { UserRole } from "@/lib/types";

export const runtime = "nodejs";

type StoredUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  salt: string;
  hash: string;
  createdAt: string;
};

function userPath(email: string) {
  const key = createHash("sha256").update(email).digest("hex");
  return path.join(process.cwd(), ".data", "users", `${key}.json`);
}

function hashPassword(password: string, salt: string) {
  return scryptSync(password, salt, 64).toString("hex");
}

function verifyPassword(password: string, salt: string, storedHex: string) {
  const candidate = Buffer.from(hashPassword(password, salt), "hex");
  const expected = Buffer.from(storedHex, "hex");
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const mode = body && typeof body === "object" ? (body as Record<string, unknown>).mode : null;

  if (mode === "signup") {
    const input = parseSignUp(body);
    if (!input) {
      return Response.json(
        { error: "Enter your full name, a valid email address, and a password of at least 8 characters." },
        { status: 400 },
      );
    }

    const salt = randomBytes(16).toString("hex");
    const record: StoredUser = {
      id: `user-${createHash("sha256").update(input.email).digest("hex").slice(0, 10)}`,
      name: input.name,
      email: input.email,
      role: input.role,
      salt,
      hash: hashPassword(input.password, salt),
      createdAt: new Date().toISOString(),
    };
    const file = userPath(input.email);
    try {
      await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
      await writeFile(file, JSON.stringify(record), { flag: "wx", mode: 0o600 });
    } catch (error) {
      if ((error as NodeJS.ErrnoException)?.code === "EEXIST") {
        return Response.json({ error: "An account with this email already exists. Try signing in." }, { status: 409 });
      }
      return Response.json({ error: "We couldn’t create your account. Please try again." }, { status: 503 });
    }
    return Response.json(
      { user: { id: record.id, name: record.name, email: record.email, role: record.role } },
      { status: 201 },
    );
  }

  if (mode === "signin") {
    const input = parseSignIn(body);
    if (!input) {
      return Response.json({ error: "Enter a valid email address and your password." }, { status: 400 });
    }

    let raw: string;
    try {
      raw = await readFile(userPath(input.email), "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException)?.code === "ENOENT") {
        return Response.json({ error: "Incorrect email or password." }, { status: 401 });
      }
      return Response.json({ error: "We couldn’t sign you in right now. Please try again." }, { status: 503 });
    }

    let record: StoredUser;
    try {
      record = JSON.parse(raw) as StoredUser;
    } catch {
      return Response.json({ error: "We couldn’t sign you in right now. Please try again." }, { status: 503 });
    }
    if (!verifyPassword(input.password, record.salt, record.hash)) {
      return Response.json({ error: "Incorrect email or password." }, { status: 401 });
    }
    return Response.json(
      { user: { id: record.id, name: record.name, email: record.email, role: record.role ?? "patient" } },
      { status: 200 },
    );
  }

  return Response.json({ error: "Unsupported authentication request." }, { status: 400 });
}
