import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseAppointment } from "@/lib/appointments";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const input = await request.json().catch(() => null);
  const appointment = parseAppointment(input);
  if (!appointment) {
    return Response.json({ error: "Enter your full name, a valid email, and today’s date or a future date." }, { status: 400 });
  }

  const reference = randomUUID();
  const directory = path.join(process.cwd(), ".data", "appointments");
  try {
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await writeFile(path.join(directory, reference + ".json"),
      JSON.stringify({ reference, ...appointment, receivedAt: new Date().toISOString() }),
      { flag: "wx", mode: 0o600 });
  } catch {
    return Response.json({ error: "We couldn’t save your request. Please try again." }, { status: 503 });
  }
  return Response.json({ reference }, { status: 201 });
}
