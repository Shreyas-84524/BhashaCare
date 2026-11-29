export function clinicToday(now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
}

export type Appointment = { name: string; email: string; date: string };

export function parseAppointment(value: unknown): Appointment | null {
  if (!value || typeof value !== "object") return null;
  const { name, email, date } = value as Record<string, unknown>;
  if (typeof name !== "string" || !name.trim() || name.trim().length > 100) return null;
  if (typeof email !== "string" || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return null;
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < clinicToday()) return null;
  const parsedDate = new Date(date + "T00:00:00Z");
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) return null;
  return { name: name.trim(), email: email.trim(), date };
}
