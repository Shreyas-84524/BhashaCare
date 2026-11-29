"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Eye, Mic, Plus, Send, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import { AudioPlayback } from "@/components/audio-playback";
import { LanguageSelector } from "@/components/language-selector";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog, StatusBadge } from "@/components/ui/states";
import { getLanguageOption } from "@/lib/languages";
import { checkPrescriptionSafety, translateMessage } from "@/lib/services";
import { useAppStore } from "@/lib/store";
import type {
  ConsultationMessage,
  ConsultationSession,
  HistoryRecord,
  LanguageCode,
  PatientProfile,
  Prescription,
  PrescriptionItem,
  SafetyCheckReport,
  TimingSlot,
} from "@/lib/types";

export function PatientSummaryCard({
  patient,
  consultation,
  prescriptions,
  history,
}: {
  patient: PatientProfile;
  consultation: ConsultationSession;
  prescriptions: Prescription[];
  history: HistoryRecord[];
}) {
  const activeMeds = prescriptions.flatMap(rx => rx.medicines);

  return (
    <section className="bc-card" aria-label="Patient clinical summary">
      <div className="bc-card-head">
        <div>
          <span className="section-tag">Patient overview</span>
          <h2>{patient.name}</h2>
          <p className="bc-muted">
            {patient.age} yrs · {patient.gender} · Blood Group {patient.bloodGroup} · Prefers{" "}
            {getLanguageOption(patient.preferredLanguage).name}
            {patient.geneticMarkers && patient.geneticMarkers.length > 0
              ? ` · PGx: ${patient.geneticMarkers.join(", ")}`
              : ""}
          </p>
        </div>
        {consultation.urgent && <StatusBadge tone="danger">Urgent Queue</StatusBadge>}
      </div>

      <div className="bc-clinical-grid">
        <div className="bc-clinical-box">
          <h4>Patient-Confirmed Symptom Summary</h4>
          <p>{consultation.symptomSummaryConfirmed}</p>
        </div>
        <div className="bc-clinical-box is-alert">
          <h4>Documented Allergies</h4>
          <ul>
            {patient.allergies.map(allergy => (
              <li key={allergy}>{allergy}</li>
            ))}
          </ul>
        </div>
        <div className="bc-clinical-box">
          <h4>Existing Conditions</h4>
          <ul>
            {patient.conditions.map(cond => (
              <li key={cond}>{cond}</li>
            ))}
          </ul>
        </div>
        <div className="bc-clinical-box">
          <h4>Current Prescribed Medications</h4>
          {activeMeds.length === 0 ? (
            <p className="bc-muted">No active medications on file.</p>
          ) : (
            <ul>
              {activeMeds.map(med => (
                <li key={med.id}>
                  {med.medicineName} {med.strength} — {med.frequency}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="bc-clinical-history-strip">
        <h4>Recent Medical History</h4>
        <ul>
          {history
            .filter(h => h.source === "doctor-confirmed")
            .slice(0, 3)
            .map(item => (
              <li key={item.id}>
                <strong>{item.date}:</strong> {item.title} — {item.summary}
              </li>
            ))}
        </ul>
      </div>
    </section>
  );
}

const SAMPLE_PATIENT_VOICE: Record<LanguageCode, string> = {
  en: "I feel dizzy when standing up in the morning.",
  hi: "सुबह खड़े होने पर मुझे हल्का चक्कर महसूस होता है।",
  mr: "सकाळी उठल्यावर मला थोडा चक्कर आल्यासारखे वाटते.",
  gu: "સવારે ઊભા થતી વખતે મને હળવા ચક્કર આવે છે.",
  bho: "भोर में उठला पर हमरा हल्का चक्कर आवता।",
  pa: "ਸਵੇਰੇ ਉੱਠਣ ਵੇਲੇ ਮੈਨੂੰ ਹਲਕਾ ਚੱਕਰ ਮਹਿਸੂਸ ਹੁੰਦਾ ਹੈ।",
};

export function ConsultationPanel({
  consultation,
  patientLanguage,
  onNotesChange,
  onAddStatement,
}: {
  consultation: ConsultationSession;
  patientLanguage: LanguageCode;
  onNotesChange: (notes: string) => void;
  onAddStatement: (msg: ConsultationMessage) => void;
}) {
  const { state, showToast } = useAppStore();
  const [pLang, setPLang] = useState<LanguageCode>(patientLanguage);
  const [dLang, setDLang] = useState<LanguageCode>("en");
  const [patientInput, setPatientInput] = useState("");
  const [doctorInput, setDoctorInput] = useState("");
  const [translating, setTranslating] = useState<"patient" | "doctor" | null>(null);

  async function sendTurn(speaker: "patient" | "doctor", customText?: string) {
    const raw = (customText ?? (speaker === "patient" ? patientInput : doctorInput)).trim();
    if (!raw) return;
    const fromLang = speaker === "patient" ? pLang : dLang;
    const toLang = speaker === "patient" ? dLang : pLang;
    setTranslating(speaker);

    try {
      const res = await translateMessage(state, raw, fromLang, toLang);
      const now = new Date();
      const timestamp = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      onAddStatement({
        id: `msg-${Date.now()}`,
        speaker,
        originalText: raw,
        originalLang: fromLang,
        translatedText: res.translatedText,
        targetLang: toLang,
        uncertain: res.uncertain,
        timestamp,
      });
      if (!customText) {
        if (speaker === "patient") setPatientInput("");
        else setDoctorInput("");
      }
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : "Translation failed.", "error");
    } finally {
      setTranslating(null);
    }
  }

  return (
    <section className="bc-card" aria-label="Two-way voice consultation and notes">
      <div className="bc-card-head">
        <div>
          <span className="section-tag">Bilingual Consultation</span>
          <h3>Two-Way Voice Translator & Clinical Notes</h3>
        </div>
      </div>

      <div className="bc-ai-vs-clinician">
        <div className="bc-ai-summary-box">
          <div className="bc-box-label">
            <Sparkles size={14} aria-hidden="true" />
            <strong>AI-Generated Statement Summary (Read-only · Verify with patient)</strong>
          </div>
          <p>{consultation.aiDraftSummary}</p>
        </div>

        <div className="bc-doctor-notes-box">
          <label htmlFor={`notes-${consultation.id}`}>
            <strong>Editable Clinician Notes (Doctor-authored)</strong>
          </label>
          <textarea
            id={`notes-${consultation.id}`}
            rows={3}
            value={consultation.doctorNotes}
            onChange={e => onNotesChange(e.target.value)}
            placeholder="Record clinical examination findings, vitals, and follow-up plan…"
          />
        </div>
      </div>

      <div className="bc-transcript-feed" aria-live="polite">
        {consultation.statements.length === 0 ? (
          <p className="bc-muted">No translated conversation messages recorded yet for this consultation.</p>
        ) : (
          consultation.statements.map(msg => (
            <div key={msg.id} className={msg.speaker === "doctor" ? "bc-chat-bubble is-doctor" : "bc-chat-bubble is-patient"}>
              <div className="bc-chat-meta">
                <strong>{msg.speaker === "doctor" ? "Doctor" : "Patient"}</strong>
                <span>
                  {getLanguageOption(msg.originalLang).name} → {getLanguageOption(msg.targetLang).name} · {msg.timestamp}
                </span>
                {msg.uncertain && (
                  <StatusBadge tone="warning">
                    <AlertTriangle size={12} aria-hidden="true" />Verify translation
                  </StatusBadge>
                )}
              </div>
              <p className="bc-chat-orig">{msg.originalText}</p>
              <p className="bc-chat-trans">{msg.translatedText}</p>
              <AudioPlayback text={msg.translatedText} language={msg.targetLang} label="Play translation" compact />
            </div>
          ))
        )}
      </div>

      <div className="bc-two-way-controls">
        <div className="bc-mic-lane">
          <div className="bc-lane-head">
            <strong>Patient Mic</strong>
            <LanguageSelector value={pLang} onChange={setPLang} label="Patient language" compact />
          </div>
          <div className="bc-lane-input">
            <input
              type="text"
              value={patientInput}
              onChange={e => setPatientInput(e.target.value)}
              placeholder="Simulate or type patient statement…"
              aria-label="Patient statement"
            />
            <Button
              type="button"
              variant="sky"
              disabled={translating === "patient"}
              onClick={() => void sendTurn("patient", SAMPLE_PATIENT_VOICE[pLang])}
              title="Simulate patient voice input"
            >
              <Mic size={15} aria-hidden="true" />Sim Voice
            </Button>
            <Button type="button" disabled={translating === "patient"} onClick={() => void sendTurn("patient")}>
              <Send size={15} aria-hidden="true" />Send
            </Button>
          </div>
        </div>

        <div className="bc-mic-lane">
          <div className="bc-lane-head">
            <strong>Doctor Mic</strong>
            <LanguageSelector value={dLang} onChange={setDLang} label="Doctor language" compact />
          </div>
          <div className="bc-lane-input">
            <input
              type="text"
              value={doctorInput}
              onChange={e => setDoctorInput(e.target.value)}
              placeholder="Speak or type doctor guidance…"
              aria-label="Doctor statement"
            />
            <Button
              type="button"
              variant="sky"
              disabled={translating === "doctor"}
              onClick={() => void sendTurn("doctor", "Take medication after breakfast and check fasting blood sugar once a week.")}
              title="Simulate doctor voice input"
            >
              <Mic size={15} aria-hidden="true" />Sim Voice
            </Button>
            <Button type="button" disabled={translating === "doctor"} onClick={() => void sendTurn("doctor")}>
              <Send size={15} aria-hidden="true" />Send
            </Button>
          </div>
        </div>
      </div>

      <div className="bc-timeline-strip">
        <h4>Consultation Timeline</h4>
        <ul>
          {consultation.timeline.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const DEFAULT_ROW = (): PrescriptionItem => ({
  id: `item-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
  medicineName: "",
  strength: "",
  dosage: "1 tablet",
  frequency: "Once daily",
  timingSlot: "morning",
  scheduledTime: "08:00",
  durationDays: 14,
  instructions: "After meal with water",
});

export function PrescriptionEditor({
  patientId,
  items,
  notes,
  onItemsChange,
  onNotesChange,
  onApprove,
  saving,
  title = "Structured Prescription Editor",
}: {
  patientId?: string;
  items: PrescriptionItem[];
  notes: string;
  onItemsChange: (next: PrescriptionItem[]) => void;
  onNotesChange: (next: string) => void;
  onApprove: () => Promise<void>;
  saving?: boolean;
  title?: string;
}) {
  const { showToast } = useAppStore();
  const [previewOpen, setPreviewOpen] = useState(false);
  const [checkingSafety, setCheckingSafety] = useState(false);
  const [safetyReport, setSafetyReport] = useState<SafetyCheckReport | null>(null);

  function updateItem(id: string, patch: Partial<PrescriptionItem>) {
    onItemsChange(items.map(it => (it.id === id ? { ...it, ...patch } : it)));
  }

  async function runSafetyCheck(candidateItems: PrescriptionItem[]) {
    if (!patientId || candidateItems.length === 0) {
      setSafetyReport(null);
      return;
    }
    setCheckingSafety(true);
    try {
      const report = await checkPrescriptionSafety(patientId, candidateItems);
      setSafetyReport(report);
    } catch {
      setSafetyReport(null);
    } finally {
      setCheckingSafety(false);
    }
  }

  function openPreviewWithSafetyCheck() {
    setPreviewOpen(true);
    void runSafetyCheck(validItems);
  }

  function applyAlternative(flaggedMedicineName: string, alternativeName: string) {
    const updated = items.map(it =>
      it.medicineName.trim().toLowerCase() === flaggedMedicineName.trim().toLowerCase()
        ? { ...it, medicineName: alternativeName }
        : it,
    );
    onItemsChange(updated);
    showToast(`Switched ${flaggedMedicineName} to ${alternativeName}. Re-evaluating safety…`, "info");
    const nextValid = updated.filter(it => it.medicineName.trim() && it.strength.trim());
    void runSafetyCheck(nextValid);
  }

  function simulateDictation() {
    const dictated: PrescriptionItem = {
      id: `item-${Date.now()}`,
      medicineName: "Paracetamol",
      strength: "650 mg",
      dosage: "1 tablet",
      frequency: "Twice daily (SOS)",
      timingSlot: "morning",
      scheduledTime: "08:30",
      durationDays: 5,
      instructions: "Take after food if fever or discomfort persists",
    };
    onItemsChange([...items, dictated]);
    showToast("Simulated voice dictation added a draft medicine row. Review before approving.", "info");
  }

  const validItems = items.filter(it => it.medicineName.trim() && it.strength.trim());

  return (
    <section className="bc-card" aria-label={title}>
      <div className="bc-card-head">
        <div>
          <span className="section-tag">Clinician Sign-Off Required</span>
          <h3>{title}</h3>
        </div>
        <div className="bc-toolbar-actions">
          <Button type="button" variant="sky" onClick={simulateDictation}>
            <Mic size={15} aria-hidden="true" />Voice Dictate Row
          </Button>
          <Button type="button" variant="sky" onClick={() => onItemsChange([...items, DEFAULT_ROW()])}>
            <Plus size={15} aria-hidden="true" />Add Medicine
          </Button>
        </div>
      </div>

      <div className="bc-rx-rows">
        {items.map((item, idx) => (
          <div key={item.id} className="bc-rx-row">
            <div className="bc-rx-row-head">
              <strong>Medicine #{idx + 1}</strong>
              {items.length > 1 && (
                <button
                  type="button"
                  className="bc-icon-btn"
                  aria-label={`Remove medicine ${idx + 1}`}
                  onClick={() => onItemsChange(items.filter(it => it.id !== item.id))}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              )}
            </div>
            <div className="bc-rx-fields">
              <label>
                <span>Medicine Name</span>
                <input
                  value={item.medicineName}
                  onChange={e => updateItem(item.id, { medicineName: e.target.value })}
                  placeholder="e.g. Metformin SR"
                />
              </label>
              <label>
                <span>Strength</span>
                <input
                  value={item.strength}
                  onChange={e => updateItem(item.id, { strength: e.target.value })}
                  placeholder="e.g. 500 mg"
                />
              </label>
              <label>
                <span>Dosage</span>
                <input
                  value={item.dosage}
                  onChange={e => updateItem(item.id, { dosage: e.target.value })}
                  placeholder="e.g. 1 tablet"
                />
              </label>
              <label>
                <span>Frequency</span>
                <input
                  value={item.frequency}
                  onChange={e => updateItem(item.id, { frequency: e.target.value })}
                  placeholder="e.g. Once daily"
                />
              </label>
              <label>
                <span>Timing Slot</span>
                <select
                  value={item.timingSlot}
                  onChange={e => updateItem(item.id, { timingSlot: e.target.value as TimingSlot })}
                >
                  <option value="morning">Morning</option>
                  <option value="afternoon">Afternoon</option>
                  <option value="evening">Evening</option>
                  <option value="night">Night</option>
                </select>
              </label>
              <label>
                <span>Alarm Time</span>
                <input
                  type="time"
                  value={item.scheduledTime}
                  onChange={e => updateItem(item.id, { scheduledTime: e.target.value })}
                />
              </label>
              <label>
                <span>Duration (days)</span>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={item.durationDays}
                  onChange={e => updateItem(item.id, { durationDays: Number(e.target.value) || 1 })}
                />
              </label>
              <label className="bc-rx-wide">
                <span>Special Instructions</span>
                <input
                  value={item.instructions}
                  onChange={e => updateItem(item.id, { instructions: e.target.value })}
                  placeholder="e.g. Take after breakfast with water"
                />
              </label>
            </div>
          </div>
        ))}
      </div>

      <label className="bc-rx-notes">
        <span>Clinician Prescription Notes</span>
        <textarea
          rows={2}
          value={notes}
          onChange={e => onNotesChange(e.target.value)}
          placeholder="Dietary advice, lab follow-up, or precautions…"
        />
      </label>

      <div className="bc-rx-footer">
        <Button type="button" variant="sky" disabled={validItems.length === 0} onClick={openPreviewWithSafetyCheck}>
          <Eye size={15} aria-hidden="true" />Preview & Approve
        </Button>
        <Button
          type="button"
          disabled={validItems.length === 0 || saving}
          onClick={openPreviewWithSafetyCheck}
        >
          <CheckCircle2 size={15} aria-hidden="true" />
          {saving ? "Approving…" : "Approve Prescription"}
        </Button>
      </div>

      <ConfirmationDialog
        open={previewOpen}
        title="Confirm & Approve Prescription"
        description="Evaluates medical history, allergies, active medications, and pharmacogenomic (PGx) markers before publishing to patient alarms and history."
        confirmLabel={safetyReport && !safetyReport.safe ? "Override & Publish" : "Approve & Publish"}
        pending={saving}
        onCancel={() => setPreviewOpen(false)}
        onConfirm={() => {
          void onApprove().then(() => setPreviewOpen(false));
        }}
      >
        <ul className="bc-preview-list">
          {validItems.map(it => (
            <li key={it.id}>
              <strong>{it.medicineName} {it.strength}</strong> — {it.dosage}, {it.frequency} ({it.timingSlot} {it.scheduledTime}) for {it.durationDays} days. <em>{it.instructions}</em>
            </li>
          ))}
        </ul>

        {patientId && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-sm">
            {checkingSafety ? (
              <p className="bc-muted m-0">Evaluating medical history, allergies, drug interactions & PGx markers…</p>
            ) : safetyReport ? (
              safetyReport.safe ? (
                <div className="flex flex-col gap-1">
                  <StatusBadge tone="success">
                    <ShieldCheck size={14} aria-hidden="true" /> Clinical & PGx Safety Check Passed
                  </StatusBadge>
                  <span className="text-xs text-slate-600">
                    Checked {safetyReport.checkedLayers.conditionsCount} conditions,{" "}
                    {safetyReport.checkedLayers.allergiesCount} allergies,{" "}
                    {safetyReport.checkedLayers.activeMedicationsCount} active meds
                    {safetyReport.checkedLayers.geneticMarkers.length > 0
                      ? `, and PGx markers (${safetyReport.checkedLayers.geneticMarkers.join(", ")})`
                      : " (no genetic report on file)"}.
                  </span>
                </div>
              ) : (
                <div className="flex flex-col gap-3" role="alert">
                  <StatusBadge tone="danger">
                    <AlertTriangle size={14} aria-hidden="true" /> {safetyReport.alerts.length} Clinical Safety Alert
                    {safetyReport.alerts.length > 1 ? "s" : ""} Detected
                  </StatusBadge>
                  {safetyReport.alerts.map(alert => (
                    <div key={alert.id} className="rounded-lg border border-red-200 bg-white p-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="text-red-900">{alert.title}</strong>
                        <StatusBadge tone={alert.severity === "high" ? "danger" : "warning"}>
                          {alert.category.toUpperCase()}
                        </StatusBadge>
                      </div>
                      <p className="mt-1 text-xs text-slate-700">{alert.reason}</p>
                      {alert.guideline && <p className="mt-1 text-[11px] font-medium text-slate-500">{alert.guideline}</p>}
                      {alert.alternatives.length > 0 && (
                        <div className="bc-suggestion-chips mt-2">
                          <span className="font-medium text-slate-700">Suggested alternatives:</span>
                          {alert.alternatives.map(alt => (
                            <button
                              key={alt}
                              type="button"
                              className="bc-voice-chip"
                              onClick={() => applyAlternative(alert.medicineName, alt)}
                            >
                              Switch to {alt}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )
            ) : null}
          </div>
        )}
      </ConfirmationDialog>
    </section>
  );
}
