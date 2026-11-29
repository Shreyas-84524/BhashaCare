"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { clinicToday } from "@/lib/appointments";

export function AppointmentForm() {
  const id = useId();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState("");
  const [minimumDate, setMinimumDate] = useState<string>();
  useEffect(() => { setMinimumDate(clinicToday()); }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError("");
    const payload = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const response = await fetch("/api/appointments", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Please try again.");
      setReceipt(result.reference.slice(0, 8).toUpperCase());
    } catch (cause) {
      setError(cause instanceof TypeError ? "Check your connection and try again." :
        cause instanceof Error ? cause.message : "Please try again.");
    } finally {
      setPending(false);
    }
  }
  return <div className="booking-panel">
    {receipt ? <div className="booking-receipt">
      <Check size={32} aria-hidden="true" />
      <div role="status"><h3>Request received</h3><p>Your demo reference is <strong>{receipt}</strong>. This request does not reserve a clinical appointment.</p></div>
      <Button variant="sky" onClick={() => setReceipt("")}>Make another request</Button>
    </div> : <form onSubmit={submit} aria-label="Request a demo appointment" aria-describedby={id + "-note"}>
      <label htmlFor={id + "-name"}>Full name</label>
      <Input id={id + "-name"} name="name" autoComplete="name" placeholder="Enter your full name" required maxLength={100} />
      <label htmlFor={id + "-email"}>Email address</label>
      <Input id={id + "-email"} name="email" type="email" autoComplete="email" placeholder="Your email address" required maxLength={254} />
      <label htmlFor={id + "-date"}>Appointment date</label>
      <Input id={id + "-date"} name="date" type="date" min={minimumDate} onFocus={() => setMinimumDate(clinicToday())} required />
      {error && <p role="alert" className="form-error">{error}</p>}
      <Button type="submit" variant="sky" className="mt-4 w-full" disabled={pending}>{pending ? "Saving request…" : "Book appointment"}</Button>
      <p id={id + "-note"} className="form-note">Demo booking · Use sample details</p>
    </form>}
  </div>;
}
