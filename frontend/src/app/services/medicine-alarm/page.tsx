"use client";

import { useEffect, useMemo, useState } from "react";
import { AlarmClock, AlertCircle, History, Volume2 } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { playAlarmChime } from "@/components/audio-playback";
import { LanguageSelector } from "@/components/language-selector";
import { AlarmCard, FullScreenAlarmModal, MedicineCard } from "@/components/medicine-alarm-parts";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingSkeleton, StatusBadge } from "@/components/ui/states";
import { getAlarmHistory, getMedicineSchedule, toggleDoseAlarm, updateMedicineStatus } from "@/lib/services";
import { useAppStore } from "@/lib/store";
import type { AlarmSound, DoseStatus, MedicineDose, TimingSlot } from "@/lib/types";

const SLOTS: Array<{ key: TimingSlot | "all"; label: string }> = [
  { key: "all", label: "All Times" },
  { key: "morning", label: "Morning" },
  { key: "afternoon", label: "Afternoon" },
  { key: "evening", label: "Evening" },
  { key: "night", label: "Night" },
];

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function formatCountdown(targetTime: string, now: Date): string {
  const [hh, mm] = targetTime.split(":").map(Number);
  const target = new Date(now);
  target.setHours(hh || 0, mm || 0, 0, 0);
  if (target <= now) target.setDate(target.getDate() + 1);
  const diffMin = Math.max(1, Math.round((target.getTime() - now.getTime()) / 60000));
  const hrs = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  return hrs > 0 ? `In ${hrs}h ${mins}m` : `In ${mins}m`;
}

export default function MedicineAlarmPage() {
  const { state, hydrated, setState, setActivePatient, updateAlarmPrefs, showToast } = useAppStore();
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [slotFilter, setSlotFilter] = useState<TimingSlot | "all">("all");
  const [activeAlarm, setActiveAlarm] = useState<MedicineDose | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  async function loadSchedule() {
    setLoading(true);
    setError("");
    try {
      const [dosesData, historyData] = await Promise.all([
        getMedicineSchedule(state, state.activePatientId),
        getAlarmHistory(state.activePatientId),
      ]);
      setState(curr => ({
        ...curr,
        doses: [...curr.doses.filter(d => d.patientId !== state.activePatientId), ...dosesData],
        alarmHistory: historyData,
      }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load medicine schedule.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!hydrated || !state.session) return;
    void loadSchedule();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, state.session?.id, state.activePatientId]);

  const patient = state.profiles.find(p => p.id === state.activePatientId) ?? state.profiles[0];
  const doses = useMemo(
    () =>
      state.doses
        .filter(d => d.patientId === patient.id)
        .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime)),
    [state.doses, patient.id],
  );

  const filteredDoses = slotFilter === "all" ? doses : doses.filter(d => d.timingSlot === slotFilter);
  const upcomingDose = doses.find(d => d.status === "pending" || d.status === "snoozed") ?? doses[0] ?? null;
  const takenCount = doses.filter(d => d.status === "taken").length;
  const completionPct = doses.length ? Math.round((takenCount / doses.length) * 100) : 0;

  async function handleStatusChange(doseId: string, status: DoseStatus, viaVoice = false) {
    setBusyId(doseId);
    try {
      const next = await updateMedicineStatus(state, doseId, status, viaVoice);
      setState(next);
      setActiveAlarm(null);
      showToast(`Dose marked as ${status}.`, "success");
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : "Could not update dose.", "error");
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleAlarm(doseId: string, enabled: boolean) {
    setState(curr => ({
      ...curr,
      doses: curr.doses.map(d => (d.id === doseId ? { ...d, alarmEnabled: enabled } : d)),
    }));
    try {
      await toggleDoseAlarm(doseId, enabled);
      showToast(enabled ? "In-app alarm enabled." : "In-app alarm muted for this dose.", "info");
    } catch (cause) {
      setState(curr => ({
        ...curr,
        doses: curr.doses.map(d => (d.id === doseId ? { ...d, alarmEnabled: !enabled } : d)),
      }));
      showToast(cause instanceof Error ? cause.message : "Could not update alarm.", "error");
    }
  }

  function triggerDemoAlarm(dose: MedicineDose) {
    playAlarmChime(state.alarmPrefs.sound);
    setActiveAlarm(dose);
  }

  const todayFormatted = now.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <AppShell
      tag="Service 1 · Medicine Alarm System"
      title={`${getGreeting()}, ${patient.name}`}
      subtitle={`${todayFormatted} · Schedules originate strictly from doctor-approved prescriptions.`}
      breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Medicine Alarms" }]}
    >
      <div className="bc-toolbar">
        <label className="bc-select-field">
          <span>Family Member</span>
          <select value={patient.id} onChange={e => setActivePatient(e.target.value)}>
            {state.profiles.map(p => (
              <option key={p.id} value={p.id}>{p.name} ({p.relation})</option>
            ))}
          </select>
        </label>

        <LanguageSelector
          label="Spoken Reminder Language"
          value={state.alarmPrefs.language}
          onChange={language => updateAlarmPrefs({ language })}
        />

        <label className="bc-select-field">
          <span>Alarm Sound</span>
          <select
            value={state.alarmPrefs.sound}
            onChange={e => updateAlarmPrefs({ sound: e.target.value as AlarmSound })}
          >
            <option value="soft-chime">Soft Chime</option>
            <option value="classic-bell">Classic Bell</option>
            <option value="gentle-pulse">Gentle Pulse</option>
          </select>
        </label>

        <Button type="button" variant="sky" onClick={() => playAlarmChime(state.alarmPrefs.sound)}>
          <Volume2 size={15} aria-hidden="true" />Test Sound
        </Button>
      </div>

      <p className="bc-disclaimer-note">
        <AlertCircle size={15} aria-hidden="true" />
        <span>
          In-app demonstration alarms work while the app is open; background or locked-screen alarms require native mobile device support.
        </span>
      </p>

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadSchedule} />
      ) : (
        <>
          <div className="bc-alarm-top-grid">
            {upcomingDose ? (
              <AlarmCard
                dose={upcomingDose}
                countdownLabel={formatCountdown(upcomingDose.scheduledTime, now)}
                language={state.alarmPrefs.language}
                onTriggerDemo={triggerDemoAlarm}
                onQuickTaken={id => void handleStatusChange(id, "taken")}
              />
            ) : (
              <EmptyState title="No active alarms" description="No doctor-prescribed doses are scheduled for this profile yet." />
            )}

            <section className="bc-completion-card" aria-label="Daily medication completion">
              <span className="section-tag">Daily completion</span>
              <strong>{completionPct}%</strong>
              <p>{takenCount} of {doses.length} scheduled doses taken today</p>
              <div className="bc-progress-track" role="progressbar" aria-valuenow={completionPct} aria-valuemin={0} aria-valuemax={100}>
                <div style={{ width: `${completionPct}%` }} />
              </div>
              <small>Updating any dose immediately syncs your dashboard and alarm log.</small>
            </section>
          </div>

          <section className="bc-section-block" aria-labelledby="timeline-heading">
            <div className="bc-section-head">
              <h2 id="timeline-heading">Today’s Medication Timeline</h2>
              <div className="bc-filter-pills" role="group" aria-label="Filter by time of day">
                {SLOTS.map(slot => (
                  <button
                    key={slot.key}
                    type="button"
                    aria-pressed={slotFilter === slot.key}
                    onClick={() => setSlotFilter(slot.key)}
                  >
                    {slot.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredDoses.length === 0 ? (
              <EmptyState
                title="No medicines in this time slot"
                description="Switch to All Times to review the full prescribed schedule."
                action={<Button type="button" onClick={() => setSlotFilter("all")}>Show all doses</Button>}
              />
            ) : (
              <div className="bc-med-grid">
                {filteredDoses.map(dose => (
                  <MedicineCard
                    key={dose.id}
                    dose={dose}
                    language={state.alarmPrefs.language}
                    busy={busyId === dose.id}
                    onStatusChange={(id, status) => void handleStatusChange(id, status)}
                    onToggleAlarm={handleToggleAlarm}
                    onTriggerDemo={triggerDemoAlarm}
                  />
                ))}
              </div>
            )}
          </section>

          <section className="bc-section-block" aria-labelledby="history-heading">
            <h2 id="history-heading">
              <History size={22} aria-hidden="true" /> Alarm Action Log
            </h2>
            {state.alarmHistory.length === 0 ? (
              <EmptyState title="No logged alarm actions" description="Confirm, snooze, or skip a dose above to record it here." />
            ) : (
              <ul className="bc-log-list">
                {state.alarmHistory.slice(0, 8).map(entry => (
                  <li key={entry.id}>
                    <div>
                      <strong>{entry.medicineName}</strong>
                      <span>Scheduled {entry.scheduledTime} · Recorded {entry.actedAt}</span>
                    </div>
                    <div className="bc-log-badges">
                      {entry.viaVoice && <StatusBadge tone="info">Voice Ack</StatusBadge>}
                      <StatusBadge tone={entry.action === "taken" ? "success" : entry.action === "snoozed" ? "warning" : "neutral"}>
                        {entry.action}
                      </StatusBadge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      <FullScreenAlarmModal
        dose={activeAlarm}
        language={state.alarmPrefs.language}
        onAction={(id, status, viaVoice) => void handleStatusChange(id, status, viaVoice)}
        onClose={() => setActiveAlarm(null)}
      />
    </AppShell>
  );
}
