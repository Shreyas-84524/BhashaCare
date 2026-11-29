"use client";

import { useState } from "react";
import { Calendar, Clock, Globe, MapPin, Ticket } from "lucide-react";
import { AudioPlayback } from "@/components/audio-playback";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog, StatusBadge, type BadgeTone } from "@/components/ui/states";
import { getLanguageOption } from "@/lib/languages";
import type { DoctorProfile, DoctorSlot, DoctorStatus, LanguageCode, OpdToken, PatientProfile } from "@/lib/types";
import { cn } from "@/lib/utils";

const STATUS_DISPLAY: Record<DoctorStatus, { label: string; tone: BadgeTone }> = {
  available: { label: "Available", tone: "success" },
  "in-consultation": { label: "In Consultation", tone: "info" },
  "on-break": { label: "On Break", tone: "warning" },
  "off-duty": { label: "Off Duty", tone: "neutral" },
  emergency: { label: "Emergency / Surgery", tone: "danger" },
};

export function AvailabilityBadge({ status }: { status: DoctorStatus }) {
  const meta = STATUS_DISPLAY[status];
  return <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>;
}

export function AppointmentSlot({
  slot,
  disabled,
  onSelect,
}: {
  slot: DoctorSlot;
  disabled?: boolean;
  onSelect: (slot: DoctorSlot) => void;
}) {
  const booked = slot.status === "booked";
  return (
    <button
      type="button"
      className={cn("bc-slot-btn", booked && "is-booked")}
      disabled={booked || disabled}
      onClick={() => onSelect(slot)}
      aria-label={booked ? `${slot.time} unavailable` : `Book ${slot.time}`}
    >
      <span>{slot.time}</span>
      <small>{booked ? "Booked" : "Open"}</small>
    </button>
  );
}

export function DoctorCard({
  doctor,
  selectedDate,
  onPickSlot,
}: {
  doctor: DoctorProfile;
  selectedDate: string;
  onPickSlot: (doctor: DoctorProfile, slot: DoctorSlot) => void;
}) {
  const slots = doctor.slotsByDate[selectedDate] ?? [];
  const offDuty = doctor.status === "off-duty" || doctor.status === "emergency";

  return (
    <article className="bc-doctor-card" aria-label={doctor.name}>
      <div className="bc-doctor-head">
        <div>
          <span className="bc-dept-label">{doctor.department}</span>
          <h3>{doctor.name}</h3>
          <p className="bc-muted">{doctor.specialization} · {doctor.experienceYears} yrs exp</p>
        </div>
        <AvailabilityBadge status={doctor.status} />
      </div>

      <div className="bc-doctor-meta">
        <span>
          <Clock size={14} aria-hidden="true" />
          {doctor.status === "off-duty" ? "Off duty today" : `Est. wait ~${doctor.waitMinutes} mins`}
        </span>
        <span>
          <MapPin size={14} aria-hidden="true" />
          {doctor.room}
        </span>
        <span>
          <Calendar size={14} aria-hidden="true" />
          Next: {doctor.nextAvailable}
        </span>
        <span>
          <Globe size={14} aria-hidden="true" />
          {doctor.languages.map(code => getLanguageOption(code).name).join(", ")}
        </span>
      </div>

      <div className="bc-slots-wrap">
        <span className="bc-slots-title">Available Slots ({selectedDate})</span>
        {slots.length === 0 || doctor.status === "off-duty" ? (
          <p className="bc-muted">No open slots on {selectedDate}. Try tomorrow’s date.</p>
        ) : (
          <div className="bc-slots-grid">
            {slots.map(slot => (
              <AppointmentSlot
                key={slot.id}
                slot={slot}
                disabled={offDuty}
                onSelect={picked => onPickSlot(doctor, picked)}
              />
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

export function OpdTokenCard({
  token,
  language,
  onAdvanceQueue,
}: {
  token: OpdToken;
  language: LanguageCode;
  onAdvanceQueue?: () => void;
}) {
  const announcement: Record<LanguageCode, string> = {
    en: `Live OPD Token ${token.tokenNumber}. Queue position ${token.queuePosition} for ${token.doctorName} in ${token.room}. Estimated wait ${token.estimatedWaitMinutes} minutes.`,
    hi: `लाइव ओपीडी टोकन ${token.tokenNumber}। ${token.doctorName} (${token.room}) के लिए कतार स्थान ${token.queuePosition}। अनुमानित प्रतीक्षा ${token.estimatedWaitMinutes} मिनट।`,
    mr: `लाइव्ह ओपीडी टोकन ${token.tokenNumber}. ${token.doctorName} (${token.room}) साठी रांग क्रमांक ${token.queuePosition}. अंदाजे वेळ ${token.estimatedWaitMinutes} मिनिटे.`,
    gu: `લાઇવ ઓપીડી ટોકન ${token.tokenNumber}. ${token.doctorName} (${token.room}) માટે ક્રમ ${token.queuePosition}. અંદાજિત રાહ ${token.estimatedWaitMinutes} મિનિટ.`,
    bho: `लाइव ओपीडी टोकन ${token.tokenNumber}। ${token.doctorName} के कमरा ${token.room} में नंबर ${token.queuePosition} बा।`,
    pa: `ਲਾਈਵ ਓਪੀਡੀ ਟੋਕਨ ${token.tokenNumber}। ${token.doctorName} (${token.room}) ਲਈ ਕਤਾਰ ਨੰਬਰ ${token.queuePosition}।`,
  };

  return (
    <section className="bc-opd-card" aria-label="Live OPD Token">
      <div className="bc-opd-main">
        <div>
          <span className="bc-opd-eyebrow">
            <Ticket size={15} aria-hidden="true" />Live OPD Token
          </span>
          <h2>{token.tokenNumber}</h2>
          <p>
            {token.doctorName} · {token.department} · <strong>{token.room}</strong>
          </p>
          <p className="bc-opd-time">Slot: {token.date} at {token.time}</p>
        </div>

        <div className="bc-opd-metrics">
          <div>
            <span>Queue Position</span>
            <strong>#{token.queuePosition}</strong>
          </div>
          <div>
            <span>Est. Wait</span>
            <strong>~{token.estimatedWaitMinutes} min</strong>
          </div>
        </div>
      </div>

      <div className="bc-opd-footer">
        <AudioPlayback text={announcement[language] ?? announcement.en} language={language} label="Speak OPD token" />
        {onAdvanceQueue && (
          <Button type="button" variant="sky" onClick={onAdvanceQueue}>
            Simulate Queue Progress
          </Button>
        )}
      </div>
    </section>
  );
}

export function BookingModal({
  open,
  doctor,
  slot,
  date,
  profiles,
  activePatientId,
  pending,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  doctor: DoctorProfile | null;
  slot: DoctorSlot | null;
  date: string;
  profiles: PatientProfile[];
  activePatientId: string;
  pending: boolean;
  onConfirm: (patientId: string, reason: string) => void;
  onCancel: () => void;
}) {
  const [patientId, setPatientId] = useState(activePatientId);
  const [reason, setReason] = useState("Consultation & symptom review");

  return (
    <ConfirmationDialog
      open={open && Boolean(doctor && slot)}
      title="Confirm Appointment Booking"
      description={doctor && slot ? `${doctor.name} (${doctor.department}) · ${date} at ${slot.time} in ${doctor.room}` : undefined}
      confirmLabel="Confirm Booking"
      pending={pending}
      onCancel={onCancel}
      onConfirm={() => onConfirm(patientId, reason)}
    >
      <div className="bc-modal-form">
        <label>
          <span>Patient Profile</span>
          <select value={patientId} onChange={e => setPatientId(e.target.value)}>
            {profiles.map(p => (
              <option key={p.id} value={p.id}>{p.name} ({p.relation})</option>
            ))}
          </select>
        </label>
        <label>
          <span>Visit Reason (optional)</span>
          <input value={reason} onChange={e => setReason(e.target.value)} maxLength={120} />
        </label>
      </div>
    </ConfirmationDialog>
  );
}
