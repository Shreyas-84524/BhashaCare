"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { BookOpen, PlusCircle } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { AudioPlayback } from "@/components/audio-playback";
import { PatientHistoryTimeline } from "@/components/patient-history-timeline";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingSkeleton, StatusBadge } from "@/components/ui/states";
import { VoiceAssistant } from "@/components/voice-assistant";
import { addPatientSymptom, getPatientHistory, getPrescriptions } from "@/lib/services";
import { useAppStore } from "@/lib/store";
import type { HistoryKind } from "@/lib/types";

type HistoryFilter = "all" | HistoryKind;

const FILTERS: Array<{ key: HistoryFilter; label: string }> = [
  { key: "all", label: "All Records" },
  { key: "consultation", label: "Consultations" },
  { key: "prescription", label: "Prescriptions" },
  { key: "procedure", label: "Procedures" },
  { key: "patient-update", label: "Patient Updates" },
];

function PatientHistoryContent() {
  const searchParams = useSearchParams();
  const { state, hydrated, setState, setActivePatient, showToast } = useAppStore();

  const initialFilter = (searchParams.get("filter") as HistoryFilter | null) ?? "all";
  const [filter, setFilter] = useState<HistoryFilter>(
    FILTERS.some(f => f.key === initialFilter) ? initialFilter : "all",
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [symptomText, setSymptomText] = useState("");
  const [composeOpen, setComposeOpen] = useState(() => searchParams.get("compose") === "symptom");

  async function loadHistory() {
    setLoading(true);
    setError("");
    try {
      const [historyItems, rxItems] = await Promise.all([
        getPatientHistory(state, state.activePatientId),
        getPrescriptions(state, state.activePatientId),
      ]);
      setState(curr => ({
        ...curr,
        history: [...historyItems, ...curr.history.filter(h => h.patientId !== state.activePatientId)],
        prescriptions: [...rxItems, ...curr.prescriptions.filter(rx => rx.patientId !== state.activePatientId)],
      }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load patient history.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!hydrated || !state.session) return;
    void loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, state.session?.id, state.activePatientId]);

  const patient = state.profiles.find(p => p.id === state.activePatientId) ?? state.profiles[0];

  const allRecords = useMemo(
    () =>
      state.history
        .filter(h => h.patientId === patient.id && (h.approvedForPatient || h.source === "patient-reported"))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.history, patient.id],
  );

  const visibleRecords = filter === "all" ? allRecords : allRecords.filter(r => r.kind === filter);
  const doctorPrescriptions = state.prescriptions.filter(rx => rx.patientId === patient.id);

  const healthStory = useMemo(() => {
    const confirmed = allRecords.filter(r => r.source === "doctor-confirmed");
    const lastConsult = confirmed.find(r => r.kind === "consultation");
    const rxList = doctorPrescriptions.flatMap(rx => rx.medicines).map(m => `${m.medicineName} (${m.strength})`);
    const pgx = patient.geneticMarkers?.length
      ? ` Pharmacogenomic markers on file: ${patient.geneticMarkers.join(", ")}.`
      : "";
    return `${patient.name} (${patient.age} yrs, ${patient.gender}) manages ${patient.conditions.join(" and ")}. Documented allergies: ${patient.allergies.join(", ")}.${pgx} ${
      lastConsult
        ? `Most recent confirmed consultation was on ${lastConsult.date} with ${lastConsult.doctorName ?? "their doctor"}: ${lastConsult.summary}`
        : "No recent doctor consultations recorded yet."
    } ${rxList.length ? `Active prescribed medicines include ${rxList.join(", ")}.` : ""}`;
  }, [allRecords, doctorPrescriptions, patient]);

  async function addSymptomUpdate(customText?: string) {
    const text = (customText ?? symptomText).trim();
    if (!text) return;
    try {
      const newItem = await addPatientSymptom(patient.id, text);
      setState(curr => ({ ...curr, history: [newItem, ...curr.history] }));
      if (!customText) setSymptomText("");
      setComposeOpen(false);
      setFilter("all");
      showToast("Patient-reported update added to timeline.", "success");
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : "Could not save symptom update.", "error");
    }
  }

  return (
    <AppShell
      tag="Service 6 · Patient History Description"
      title="Medical History & Health Story"
      subtitle="Chronological family health records with clear separation between doctor-confirmed and patient-reported entries."
      breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Patient History" }]}
    >
      <div className="bc-toolbar">
        <label className="bc-select-field">
          <span>Verified Family Member</span>
          <select value={patient.id} onChange={e => setActivePatient(e.target.value)}>
            {state.profiles.map(p => (
              <option key={p.id} value={p.id}>{p.name} ({p.relation})</option>
            ))}
          </select>
        </label>

        <Button type="button" onClick={() => setComposeOpen(v => !v)}>
          <PlusCircle size={15} aria-hidden="true" />Add Symptom Update
        </Button>
      </div>

      <section className="bc-story-hero" aria-label="My Health Story">
        <div className="bc-story-hero-head">
          <div>
            <span className="section-tag">
              <BookOpen size={12} aria-hidden="true" /> My Health Story
            </span>
            <h2>{patient.name}’s Summary</h2>
          </div>
          <AudioPlayback text={healthStory} language={state.language} label="Play Health Story" />
        </div>
        <p>{healthStory}</p>
        <div className="bc-story-badges">
          <StatusBadge tone="info">Blood Group {patient.bloodGroup}</StatusBadge>
          {patient.conditions.map(c => (
            <StatusBadge key={c} tone="neutral">{c}</StatusBadge>
          ))}
          {patient.allergies.map(a => (
            <StatusBadge key={a} tone="danger">Allergy: {a}</StatusBadge>
          ))}
          {patient.geneticMarkers && patient.geneticMarkers.length > 0 ? (
            patient.geneticMarkers.map(marker => (
              <StatusBadge key={marker} tone="warning">PGx Marker: {marker}</StatusBadge>
            ))
          ) : (
            <StatusBadge tone="neutral">PGx: No genetic report on file</StatusBadge>
          )}
        </div>
      </section>

      <VoiceAssistant
        compact
        autoNavigate={false}
        title="Voice Medical History Assistant"
        sampleCommands={[
          "Show my previous consultation",
          "What medicines did my doctor prescribe last time?",
          "Tell me about my medical history",
          "Add an update about my symptoms",
        ]}
        onTranscriptAction={transcript => {
          const q = transcript.toLowerCase();
          if (q.includes("previous consultation") || q.includes("last consultation")) {
            setFilter("consultation");
            const last = allRecords.find(r => r.kind === "consultation");
            return last
              ? `Your last confirmed consultation was on ${last.date} with ${last.doctorName}: ${last.summary}`
              : "No confirmed consultations were found for this profile.";
          }
          if (q.includes("prescribe") || q.includes("medicine") || q.includes("last time")) {
            setFilter("prescription");
            const lastRx = doctorPrescriptions[0];
            return lastRx
              ? `On ${lastRx.date}, ${lastRx.doctorName} prescribed: ${lastRx.medicines.map(m => `${m.medicineName} ${m.strength}`).join(", ")}.`
              : "No prescriptions found on file.";
          }
          if (q.includes("symptom") || q.includes("add an update")) {
            setComposeOpen(true);
            return "Opened the patient symptom update box below. Enter or describe your symptoms to log an unverified update.";
          }
          if (q.includes("history") || q.includes("story")) {
            setFilter("all");
            return healthStory;
          }
          return "Try asking about your previous consultation, last prescribed medicines, medical history, or adding a symptom update.";
        }}
      />

      {composeOpen && (
        <form
          className="bc-card bc-symptom-form"
          onSubmit={e => {
            e.preventDefault();
            addSymptomUpdate();
          }}
        >
          <StatusBadge tone="warning">Patient-Reported Update (Separate from Doctor Notes)</StatusBadge>
          <label htmlFor="symptom-update-box">Describe how you are feeling today</label>
          <textarea
            id="symptom-update-box"
            rows={2}
            value={symptomText}
            onChange={e => setSymptomText(e.target.value)}
            placeholder="e.g. Felt mild fatigue after afternoon walk; blood pressure at home was 128/80."
            required
          />
          <div className="bc-toolbar-actions">
            <Button type="button" variant="sky" onClick={() => setComposeOpen(false)}>Cancel</Button>
            <Button type="submit">Save Patient Update</Button>
          </div>
        </form>
      )}

      <div className="bc-filter-pills" role="group" aria-label="Filter medical history">
        {FILTERS.map(item => (
          <button
            key={item.key}
            type="button"
            aria-pressed={filter === item.key}
            onClick={() => setFilter(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadHistory} />
      ) : visibleRecords.length === 0 ? (
        <EmptyState
          title="No matching records"
          description="No history entries match this category yet."
          action={<Button type="button" onClick={() => setFilter("all")}>Show all records</Button>}
        />
      ) : (
        <PatientHistoryTimeline records={visibleRecords} language={state.language} />
      )}
    </AppShell>
  );
}

export default function PatientHistoryPage() {
  return (
    <Suspense fallback={<LoadingSkeleton rows={4} />}>
      <PatientHistoryContent />
    </Suspense>
  );
}
