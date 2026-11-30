import { env } from "../config/env.js";

// Ensure Vercel serverless functions use writable /tmp if DB_PATH wasn't overridden
export function resolveDbPath(): string {
  if (process.env.VERCEL && !process.env.DB_PATH) {
    return "/tmp/bhashacare.db";
  }
  return env.dbPath;
}
