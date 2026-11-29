"use client";

import Link from "next/link";
import {
  AlarmClock,
  ArrowRight,
  Bell,
  CalendarClock,
  FilePenLine,
  History,
  Lock,
  RefreshCw,
  Stethoscope,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/states";
import { VoiceAssistant } from "@/components/voice-assistant";
import { useAppStore } from "@/lib/store";

export default function DashboardPage() {
  const { state, setState, setActivePatient, resetDemoData, showToast } = useAppStore();
  const isDoctor = state.session?.role === "doctor";
  const patient = state.profiles.find(p => p.id === state.activePatientId) ?? state.profiles[0];
  const patientDoses = state.doses.filter(d => d.patientId === patient.id);
  const takenCount = patientDoses.filter(d => d.status === "taken").length;
  const nextDose = patientDoses.find(d => d.status === "pending" || d.status === "snoozed");
  const unreadNotifs = state.notifications.filter(n => n.patientId === patient.id && !n.read).length;
  const waitingQueueCount = state.consultations.filter(c => c.queueStatus !== "completed").length;

  const serviceCards = [
    {
      href: "/services/medicine-alarm",
      title: "Medicine Alarm System",
      description: "Daily timeline, next-dose countdown, spoken reminders, and interactive demonstration alarm.",
      badge: nextDose ? `Next: ${nextDose.scheduledTime}` : "All taken",
      tone: "info" as const,
      icon: AlarmClock,
      clinicianOnly: false,
    },
    {
      href: "/services/medicine-notifications",
      title: "Medicine Notifications",
      description: "Missed-dose alerts, prescription updates, caregiver notices, and regional audio previews.",
      badge: `${unreadNotifs} unread`,
      tone: unreadNotifs > 0 ? ("warning" as const) : ("success" as const),
      icon: Bell,
      clinicianOnly: false,
    },
    {
      href: "/services/doctor-availability",
      title: "Live Doctor Availability",
      description: "Filter 9 hospital departments, compare wait times, track your OPD token, and book open slots.",
      badge: `${state.doctors.filter(d => d.status === "available").length} available now`,
      tone: "success" as const,
      icon: CalendarClock,
      clinicianOnly: false,
    },
    {
      href: "/services/patient-history",
      title: "Patient History",
      description: "My Health Story, family records, prescriptions, procedures, and voice-assisted timeline search.",
      badge: `${state.history.filter(h => h.patientId === patient.id).length} records`,
      tone: "neutral" as const,
      icon: History,
      clinicianOnly: false,
    },
    {
      href: "/services/doctor-interface",
      title: "Doctor Interface",
      description: "Clinician queue, bilingual two-way consultation translator, and structured prescription editor.",
      badge: isDoctor ? `${waitingQueueCount} active queue` : "Clinician role",
      tone: isDoctor ? ("info" as const) : ("neutral" as const),
      icon: Stethoscope,
      clinicianOnly: true,
    },
    {
      href: "/services/description-pad",
      title: "Description Pad",
      description: "Digital handwriting & photo upload workspace with simulated OCR review and explicit approval.",
      badge: isDoctor ? "Canvas ready" : "Clinician role",
      tone: isDoctor ? ("info" as const) : ("neutral" as const),
      icon: FilePenLine,
      clinicianOnly: true,
    },
  ];

  return (
    <AppShell
      tag={isDoctor ? "Clinician dashboard" : "Care dashboard"}
      title={`Welcome, ${state.session?.name ?? patient.name}`}
      subtitle={
        isDoctor
          ? "Manage consultations, digital prescriptions, and live department availability."
          : "Navigate all six voice-first BhashaCare services from one calm dashboard."
      }
      breadcrumbs={[{ label: "Dashboard" }]}
    >
      <div className="bc-dash-top">
        <div className="bc-dash-stats" aria-label="Care summary">
          <div className="bc-stat-tile">
            <span>Daily Medicines</span>
            <strong>{takenCount}/{patientDoses.length}</strong>
            <small>{nextDose ? `Next ${nextDose.medicineName} at ${nextDose.scheduledTime}` : "Today complete"}</small>
          </div>
          <div className="bc-stat-tile">
            <span>Notifications</span>
            <strong>{unreadNotifs}</strong>
            <small>Unread alerts & updates</small>
          </div>
          <div className="bc-stat-tile">
            <span>Live OPD Token</span>
            <strong>{state.opdToken?.tokenNumber ?? "None"}</strong>
            <small>
              {state.opdToken
                ? `${state.opdToken.doctorName} · ~${state.opdToken.estimatedWaitMinutes}m wait`
                : "Book in Availability"}
            </small>
          </div>
          <div className="bc-stat-tile">
            <span>Active Profile</span>
            <select
              aria-label="Select family member profile"
              className="bc-inline-select"
              value={state.activePatientId}
              onChange={event => setActivePatient(event.target.value)}
            >
              {state.profiles.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.relation})
                </option>
              ))}
            </select>
            <small>Language: {state.language.toUpperCase()}</small>
          </div>
        </div>

        <VoiceAssistant />
      </div>

      <section aria-labelledby="dash-services-title" className="bc-dash-section">
        <div className="bc-section-head">
          <div>
            <span className="section-tag">Core services</span>
            <h2 id="dash-services-title">Choose a Service</h2>
          </div>
          <div className="bc-sim-controls">
            <label className="bc-check-inline">
              <input
                type="checkbox"
                checked={state.mockConfig.failNextRequest}
                onChange={event => {
                  const checked = event.target.checked;
                  setState(curr => ({ ...curr, mockConfig: { ...curr.mockConfig, failNextRequest: checked } }));
                  showToast(checked ? "Next mock API call will simulate an error." : "Error simulation disabled.", "info");
                }}
              />
              <span>Simulate API error</span>
            </label>
            <Button type="button" variant="sky" onClick={resetDemoData}>
              <RefreshCw size={14} aria-hidden="true" />Reset demo data
            </Button>
          </div>
        </div>

        <div className="bc-service-grid">
          {serviceCards.map(card => {
            const Icon = card.icon;
            const locked = card.clinicianOnly && !isDoctor;
            return (
              <Link
                key={card.href}
                href={card.href}
                className={card.clinicianOnly ? "bc-hub-card is-clinical" : "bc-hub-card"}
              >
                <div className="bc-hub-card-head">
                  <span className="bc-hub-icon">
                    <Icon size={21} aria-hidden="true" />
                  </span>
                  <StatusBadge tone={card.tone}>
                    {locked && <Lock size={12} aria-hidden="true" />}
                    {card.badge}
                  </StatusBadge>
                </div>
                <h3>{card.title}</h3>
                <p>{card.description}</p>
                <span className="bc-hub-cta">
                  {locked ? "Clinician access required" : "Open service"}
                  <ArrowRight size={15} aria-hidden="true" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    </AppShell>
  );
}
