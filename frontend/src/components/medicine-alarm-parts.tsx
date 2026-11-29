"use client";

import { AlarmClock, BellOff, BellRing, Check, Clock, SkipForward, Sparkles } from "lucide-react";
import { AudioPlayback } from "@/components/audio-playback";
import { Button } from "@/components/ui/button";
import { StatusBadge, type BadgeTone } from "@/components/ui/states";
import { VoiceAssistant } from "@/components/voice-assistant";
import type { DoseStatus, LanguageCode, MedicineAppearance, MedicineDose } from "@/lib/types";
import { cn } from "@/lib/utils";

const STATUS_META: Record<DoseStatus, { label: string; tone: BadgeTone }> = {
  taken: { label: "Taken", tone: "success" },
  pending: { label: "Pending", tone: "info" },
  snoozed: { label: "Snoozed", tone: "warning" },
  skipped: { label: "Skipped", tone: "neutral" },
};

export function PillIllustration({
  appearance,
  large = false,
}: {
  appearance: MedicineAppearance;
  large?: boolean;
}) {
  const size = large ? 96 : 48;
  return (
    <div className={cn("bc-pill-wrap", large && "is-large")}>
      <svg width={size} height={size * 0.68} viewBox="0 0 80 54" aria-hidden="true">
        {appearance.shape === "round" ? (
          <>
            <circle cx="40" cy="27" r="22" fill={appearance.color} stroke="#103e40" strokeWidth="2.5" />
            <line x1="25" y1="27" x2="55" y2="27" stroke={appearance.accentColor ?? "#6e9db2"} strokeWidth="2.5" />
          </>
        ) : appearance.shape === "capsule" ? (
          <>
            <rect x="8" y="11" width="64" height="32" rx="16" fill={appearance.accentColor ?? "#f3e3d3"} stroke="#103e40" strokeWidth="2.5" />
            <path d="M8 27a16 16 0 0 1 16-16h16v32H24A16 16 0 0 1 8 27Z" fill={appearance.color} />
            <rect x="8" y="11" width="64" height="32" rx="16" fill="none" stroke="#103e40" strokeWidth="2.5" />
          </>
        ) : (
          <>
            <rect x="8" y="11" width="64" height="32" rx="16" fill={appearance.color} stroke="#103e40" strokeWidth="2.5" />
            <line x1="40" y1="13" x2="40" y2="41" stroke={appearance.accentColor ?? "#9cbac6"} strokeWidth="2" />
          </>
        )}
      </svg>
      <span className="bc-pill-caption">Illustrative · {appearance.description}</span>
    </div>
  );
}

export function MedicineCard({
  dose,
  language,
  busy,
  onStatusChange,
  onToggleAlarm,
  onTriggerDemo,
}: {
  dose: MedicineDose;
  language: LanguageCode;
  busy?: boolean;
  onStatusChange: (doseId: string, status: DoseStatus) => void;
  onToggleAlarm: (doseId: string, enabled: boolean) => void;
  onTriggerDemo: (dose: MedicineDose) => void;
}) {
  const statusInfo = STATUS_META[dose.status];
  const spoken = dose.regionalInstruction[language] ?? dose.instructions;

  return (
    <article className="bc-med-card" aria-label={`${dose.medicineName} ${dose.strength}`}>
      <div className="bc-med-top">
        <PillIllustration appearance={dose.appearance} />
        <div className="bc-med-meta">
          <div className="bc-med-title-row">
            <h4>{dose.medicineName}</h4>
            <StatusBadge tone={statusInfo.tone}>{statusInfo.label}</StatusBadge>
          </div>
          <p className="bc-med-sub">
            <strong>{dose.strength}</strong> · {dose.dosage} · <span>{dose.scheduledTime}</span>
          </p>
          <p className="bc-med-rx">
            Day {dose.dayNumber} of {dose.durationDays} · Prescribed by {dose.prescribedBy}
          </p>
        </div>
      </div>

      <p className="bc-med-inst">{spoken}</p>

      <div className="bc-med-tools">
        <AudioPlayback text={spoken} language={language} label="Speak dose" compact />
        <button
          type="button"
          className={cn("bc-alarm-toggle", dose.alarmEnabled && "is-on")}
          aria-pressed={dose.alarmEnabled}
          onClick={() => onToggleAlarm(dose.id, !dose.alarmEnabled)}
        >
          {dose.alarmEnabled ? <BellRing size={15} aria-hidden="true" /> : <BellOff size={15} aria-hidden="true" />}
          <span>{dose.alarmEnabled ? "Alarm On" : "Alarm Off"}</span>
        </button>
      </div>

      <div className="bc-med-actions">
        <Button type="button" disabled={busy || dose.status === "taken"} onClick={() => onStatusChange(dose.id, "taken")}>
          <Check size={15} aria-hidden="true" />Taken
        </Button>
        <Button type="button" variant="sky" disabled={busy} onClick={() => onStatusChange(dose.id, "snoozed")}>
          <Clock size={15} aria-hidden="true" />Snooze
        </Button>
        <Button type="button" variant="sky" disabled={busy} onClick={() => onStatusChange(dose.id, "skipped")}>
          <SkipForward size={15} aria-hidden="true" />Skip
        </Button>
        <Button type="button" variant="sky" onClick={() => onTriggerDemo(dose)}>
          <AlarmClock size={15} aria-hidden="true" />Ring Demo
        </Button>
      </div>
    </article>
  );
}

export function AlarmCard({
  dose,
  countdownLabel,
  language,
  onTriggerDemo,
  onQuickTaken,
}: {
  dose: MedicineDose;
  countdownLabel: string;
  language: LanguageCode;
  onTriggerDemo: (dose: MedicineDose) => void;
  onQuickTaken: (doseId: string) => void;
}) {
  return (
    <section className="bc-upcoming-alarm" aria-label="Upcoming medication alarm">
      <div className="bc-upcoming-head">
        <div>
          <span className="bc-alarm-kicker">
            <AlarmClock size={15} aria-hidden="true" />Upcoming Alarm · {countdownLabel}
          </span>
          <h2>
            {dose.medicineName} {dose.strength}
          </h2>
          <p>
            {dose.dosage} at <strong>{dose.scheduledTime}</strong> · {dose.regionalInstruction[language] ?? dose.instructions}
          </p>
        </div>
        <PillIllustration appearance={dose.appearance} large />
      </div>
      <div className="bc-upcoming-actions">
        <Button type="button" onClick={() => onTriggerDemo(dose)}>
          <Sparkles size={16} aria-hidden="true" />Ring Full-Screen Demo Alarm
        </Button>
        <Button type="button" variant="sky" onClick={() => onQuickTaken(dose.id)}>
          <Check size={16} aria-hidden="true" />Mark Taken
        </Button>
        <AudioPlayback text={dose.regionalInstruction[language] ?? dose.instructions} language={language} label="Read aloud" />
      </div>
    </section>
  );
}

export function FullScreenAlarmModal({
  dose,
  language,
  onAction,
  onClose,
}: {
  dose: MedicineDose | null;
  language: LanguageCode;
  onAction: (doseId: string, action: DoseStatus, viaVoice?: boolean) => void;
  onClose: () => void;
}) {
  if (!dose) return null;
  const spoken = dose.regionalInstruction[language] ?? dose.instructions;

  return (
    <div className="bc-alarm-overlay" role="dialog" aria-modal="true" aria-labelledby="bc-alarm-title">
      <div className="bc-alarm-sheet">
        <span className="bc-alarm-pulse">
          <AlarmClock size={18} aria-hidden="true" />In-App Medication Alarm ({dose.scheduledTime})
        </span>
        <PillIllustration appearance={dose.appearance} large />
        <h2 id="bc-alarm-title">
          {dose.medicineName} {dose.strength}
        </h2>
        <p className="bc-alarm-dose">{dose.dosage} · {dose.timingSlot.toUpperCase()}</p>
        <p className="bc-alarm-spoken">{spoken}</p>
        <AudioPlayback text={spoken} language={language} label="Play spoken instruction" />

        <div className="bc-alarm-buttons">
          <Button type="button" className="min-h-14 text-base" onClick={() => onAction(dose.id, "taken", false)}>
            <Check size={20} aria-hidden="true" />Taken
          </Button>
          <Button type="button" variant="sky" className="min-h-14 text-base" onClick={() => onAction(dose.id, "snoozed", false)}>
            <Clock size={20} aria-hidden="true" />Snooze 10 min
          </Button>
          <Button type="button" variant="sky" className="min-h-14 text-base" onClick={() => onAction(dose.id, "skipped", false)}>
            <SkipForward size={20} aria-hidden="true" />Skip
          </Button>
        </div>

        <VoiceAssistant
          compact
          autoNavigate={false}
          title="Acknowledge by Voice"
          sampleCommands={["Taken", "Snooze", "Skip"]}
          onTranscriptAction={transcript => {
            const q = transcript.toLowerCase();
            if (q.includes("taken") || q.includes("took") || q.includes("done") || q.includes("ली") || q.includes("खा")) {
              onAction(dose.id, "taken", true);
              return `Marked ${dose.medicineName} as taken.`;
            }
            if (q.includes("snooze") || q.includes("later") || q.includes("बाद")) {
              onAction(dose.id, "snoozed", true);
              return `Snoozed ${dose.medicineName} for 10 minutes.`;
            }
            if (q.includes("skip") || q.includes("छोड़")) {
              onAction(dose.id, "skipped", true);
              return `Marked ${dose.medicineName} as skipped.`;
            }
            return "Say Taken, Snooze, or Skip to respond to this alarm.";
          }}
        />

        <button type="button" className="bc-alarm-dismiss" onClick={onClose}>
          Close demonstration screen
        </button>
      </div>
    </div>
  );
}
