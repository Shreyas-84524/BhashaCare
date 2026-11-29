"use client";

import { useMemo, useRef, useState } from "react";
import { Search, Stethoscope } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { AvailabilityBadge } from "@/components/doctor-availability-parts";
import { ConsultationPanel, PatientSummaryCard, PrescriptionEditor } from "@/components/doctor-workspace-parts";
import { Button } from "@/components/ui/button";
import { EmptyState, StatusBadge } from "@/components/ui/states";
import { addConsultationMessage, approvePrescription, updateConsultation } from "@/lib/services";
import { useAppStore } from "@/lib/store";
import type { ConsultationMessage, DoctorStatus, PrescriptionItem } from "@/lib/types";
import { cn } from "@/lib/utils";

const STATUS_OPTIONS: Array<{ value: DoctorStatus; label: string }> = [
  { value: "available", label: "Available" },
  { value: "in-consultation", label: "In Consultation" },
  { value: "on-break", label: "On Break" },
  { value: "off-duty", label: "Off Duty" },
  { value: "emergency", label: "Emergency / Surgery" },
];

export default function DoctorInterfacePage() {
  const { state, setState, setDoctorStatus, showToast } = useAppStore();
  const [queueFilter, setQueueFilter] = useState<"all" | "waiting" | "in-progress" | "completed">("all");
  const [search, setSearch] = useState("");
  const [selectedConsId, setSelectedConsId] = useState(state.consultations[0]?.id ?? "");
  const [savingRx, setSavingRx] = useState(false);

  const doctor = state.doctors.find(d => d.id === state.activeDoctorId) ?? state.doctors[0];

  const [rxItems, setRxItems] = useState<PrescriptionItem[]>([
    {
      id: "draft-1",
      medicineName: "Metformin SR",
      strength: "500 mg",
      dosage: "1 tablet",
      frequency: "Once daily",
      timingSlot: "morning",
      scheduledTime: "08:00",
      durationDays: 30,
      instructions: "After breakfast with water",
    },
  ]);
  const [rxNotes, setRxNotes] = useState("Monitor morning fasting blood sugar and return in 4 weeks.");

  const consultations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.consultations.filter(cons => {
      if (queueFilter !== "all" && cons.queueStatus !== queueFilter) return false;
      if (q) {
        const patient = state.profiles.find(p => p.id === cons.patientId);
        const hay = `${patient?.name ?? ""} ${cons.symptomSummaryConfirmed}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.consultations, state.profiles, queueFilter, search]);

  const activeCons =
    state.consultations.find(c => c.id === selectedConsId) ?? consultations[0] ?? state.consultations[0];
  const activePatient =
    state.profiles.find(p => p.id === activeCons?.patientId) ?? state.profiles[0];

  const notesTimerRef = useRef<number | null>(null);
  const waitingCount = state.consultations.filter(c => c.queueStatus === "waiting").length;
  const inProgCount = state.consultations.filter(c => c.queueStatus === "in-progress").length;
  const completedCount = state.consultations.filter(c => c.queueStatus === "completed").length;

  async function updateConsultationStatus(status: "waiting" | "in-progress" | "completed") {
    if (!activeCons) return;
    try {
      const updated = await updateConsultation(activeCons.id, { queueStatus: status });
      setState(curr => ({
        ...curr,
        consultations: curr.consultations.map(c => (c.id === activeCons.id ? updated : c)),
      }));
      showToast(`Consultation marked as ${status}.`, "success");
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : "Could not update consultation status.", "error");
    }
  }

  function handleNotesChange(doctorNotes: string) {
    if (!activeCons) return;
    const consId = activeCons.id;
    setState(curr => ({
      ...curr,
      consultations: curr.consultations.map(c => (c.id === consId ? { ...c, doctorNotes } : c)),
    }));
    if (notesTimerRef.current) window.clearTimeout(notesTimerRef.current);
    notesTimerRef.current = window.setTimeout(() => {
      void updateConsultation(consId, { doctorNotes }).catch(() => {
        showToast("Could not sync clinician notes.", "error");
      });
    }, 450);
  }

  async function handleAddStatement(msg: ConsultationMessage) {
    if (!activeCons) return;
    const consId = activeCons.id;
    try {
      const saved = await addConsultationMessage(consId, {
        speaker: msg.speaker,
        originalText: msg.originalText,
        originalLang: msg.originalLang,
        translatedText: msg.translatedText,
        targetLang: msg.targetLang,
        uncertain: msg.uncertain,
      });
      setState(curr => ({
        ...curr,
        consultations: curr.consultations.map(c =>
          c.id === consId ? { ...c, statements: [...c.statements, saved] } : c,
        ),
      }));
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : "Could not save consultation message.", "error");
    }
  }

  async function handleApproveRx() {
    if (!activePatient) return;
    setSavingRx(true);
    try {
      const valid = rxItems.filter(it => it.medicineName.trim() && it.strength.trim());
      const { nextState } = await approvePrescription(state, {
        patientId: activePatient.id,
        doctorId: doctor.id,
        medicines: valid,
        clinicianNotes: rxNotes,
        source: "doctor-workspace",
      });
      setState(nextState);
      showToast(`Prescription approved for ${activePatient.name} and synced to alarms & history.`, "success");
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : "Could not approve prescription.", "error");
    } finally {
      setSavingRx(false);
    }
  }

  return (
    <AppShell
      tag="Service 3 · Role-Protected Doctor Workspace"
      title="Doctor Consultation Interface"
      subtitle="Fictional clinical demonstration · Bilingual consultation, queue management, and structured prescribing."
      requiredRole="doctor"
      breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Doctor Workspace" }]}
    >
      <div className="bc-doc-topbar">
        <div className="bc-doc-identity">
          <Stethoscope size={20} aria-hidden="true" />
          <div>
            <strong>{doctor.name}</strong>
            <span>{doctor.department} · {doctor.room}</span>
          </div>
          <AvailabilityBadge status={doctor.status} />
        </div>

        <label className="bc-select-field">
          <span>Your Live Availability</span>
          <select
            value={doctor.status}
            onChange={e => {
              const nextStatus = e.target.value as DoctorStatus;
              setDoctorStatus(doctor.id, nextStatus);
              showToast(`Live status updated to ${nextStatus} across patient availability charts.`, "success");
            }}
          >
            {STATUS_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="bc-doc-stats">
        <div className="bc-stat-tile"><span>Today’s Appointments</span><strong>{state.appointments.length + state.consultations.length}</strong></div>
        <div className="bc-stat-tile"><span>Waiting Queue</span><strong>{waitingCount}</strong></div>
        <div className="bc-stat-tile"><span>In Consultation</span><strong>{inProgCount}</strong></div>
        <div className="bc-stat-tile"><span>Completed</span><strong>{completedCount}</strong></div>
      </div>

      <div className="bc-workspace-split">
        <aside className="bc-queue-pane" aria-label="Patient queue">
          <div className="bc-queue-controls">
            <label className="bc-search-box">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search patient or symptom…"
                aria-label="Search patients"
              />
            </label>
            <div className="bc-filter-pills" role="group" aria-label="Filter queue">
              {(["all", "waiting", "in-progress", "completed"] as const).map(f => (
                <button key={f} type="button" aria-pressed={queueFilter === f} onClick={() => setQueueFilter(f)}>
                  {f}
                </button>
              ))}
            </div>
          </div>

          {consultations.length === 0 ? (
            <EmptyState title="No matching patients" description="Clear the queue filter or search term." />
          ) : (
            <div className="bc-queue-list">
              {consultations.map(cons => {
                const pat = state.profiles.find(p => p.id === cons.patientId);
                const selected = activeCons?.id === cons.id;
                return (
                  <button
                    key={cons.id}
                    type="button"
                    className={cn("bc-queue-item", selected && "is-selected")}
                    onClick={() => setSelectedConsId(cons.id)}
                  >
                    <div className="bc-queue-item-top">
                      <strong>{pat?.name ?? "Patient"}</strong>
                      {cons.urgent && <StatusBadge tone="danger">Urgent</StatusBadge>}
                    </div>
                    <p>{cons.symptomSummaryConfirmed}</p>
                    <div className="bc-queue-item-foot">
                      <span>{cons.scheduledTime}</span>
                      <StatusBadge tone={cons.queueStatus === "completed" ? "success" : cons.queueStatus === "in-progress" ? "info" : "warning"}>
                        {cons.queueStatus}
                      </StatusBadge>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        <div className="bc-consultation-main">
          {activeCons && activePatient ? (
            <>
              <div className="bc-queue-stage-bar">
                <span>Active Consultation Status: <strong>{activeCons.queueStatus}</strong></span>
                <div className="bc-toolbar-actions">
                  <Button type="button" variant="sky" onClick={() => updateConsultationStatus("in-progress")}>
                    Mark In Progress
                  </Button>
                  <Button type="button" onClick={() => updateConsultationStatus("completed")}>
                    Mark Completed
                  </Button>
                </div>
              </div>

              <PatientSummaryCard
                patient={activePatient}
                consultation={activeCons}
                prescriptions={state.prescriptions.filter(rx => rx.patientId === activePatient.id)}
                history={state.history.filter(h => h.patientId === activePatient.id)}
              />

              <ConsultationPanel
                consultation={activeCons}
                patientLanguage={activePatient.preferredLanguage}
                onNotesChange={handleNotesChange}
                onAddStatement={handleAddStatement}
              />

              <PrescriptionEditor
                patientId={activePatient.id}
                items={rxItems}
                notes={rxNotes}
                onItemsChange={setRxItems}
                onNotesChange={setRxNotes}
                onApprove={handleApproveRx}
                saving={savingRx}
              />
            </>
          ) : (
            <EmptyState title="Select a consultation" description="Choose a patient from the queue to open their record." />
          )}
        </div>
      </div>
    </AppShell>
  );
}
