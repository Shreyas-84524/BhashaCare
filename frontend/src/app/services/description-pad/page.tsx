"use client";

import { useState } from "react";
import { AlertTriangle, Check, Mic, Sparkles } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { DescriptionCanvas } from "@/components/description-canvas";
import { PrescriptionEditor } from "@/components/doctor-workspace-parts";
import { Button } from "@/components/ui/button";
import { LoadingSkeleton, StatusBadge } from "@/components/ui/states";
import { approvePrescription, digitizePrescription, savePadDraft } from "@/lib/services";
import { useAppStore } from "@/lib/store";
import type { ExtractedMedicineCandidate, PrescriptionItem } from "@/lib/types";

export default function DescriptionPadPage() {
  const { state, setState, showToast } = useAppStore();
  const [selectedPatientId, setSelectedPatientId] = useState(state.activePatientId);
  const [canvasDataUrl, setCanvasDataUrl] = useState("");
  const [dictationNote, setDictationNote] = useState("");
  const [digitizing, setDigitizing] = useState(false);
  const [candidates, setCandidates] = useState<ExtractedMedicineCandidate[]>([]);
  const [mobileTab, setMobileTab] = useState<"write" | "digitize">("write");
  const [saving, setSaving] = useState(false);

  const [rxItems, setRxItems] = useState<PrescriptionItem[]>([
    {
      id: "pad-init-1",
      medicineName: "Metformin SR",
      strength: "500 mg",
      dosage: "1 tablet",
      frequency: "Twice daily",
      timingSlot: "morning",
      scheduledTime: "08:00",
      durationDays: 30,
      instructions: "Review extracted dose before approving",
    },
  ]);
  const [rxNotes, setRxNotes] = useState("");

  const doctor = state.doctors.find(d => d.id === state.activeDoctorId) ?? state.doctors[0];
  const patient = state.profiles.find(p => p.id === selectedPatientId) ?? state.profiles[0];

  async function handleDigitize() {
    setDigitizing(true);
    setMobileTab("digitize");
    try {
      const res = await digitizePrescription(state, dictationNote, canvasDataUrl || undefined);
      setCandidates(res.candidates);
      showToast("Simulated OCR extracted draft items. Review highlighted words and edit before saving.", "info");
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : "Digitization failed.", "error");
    } finally {
      setDigitizing(false);
    }
  }

  function applySuggestion(candId: string, replacement: string) {
    setCandidates(prev =>
      prev.map(c => (c.id === candId ? { ...c, medicineName: replacement, uncertainWords: [] } : c)),
    );
  }

  function loadCandidatesIntoEditor() {
    const mapped: PrescriptionItem[] = candidates.map((c, idx) => ({
      id: `pad-rx-${Date.now()}-${idx}`,
      medicineName: c.medicineName,
      strength: c.strength,
      dosage: c.dosage,
      frequency: c.frequency,
      timingSlot: c.timingSlot,
      scheduledTime: c.scheduledTime,
      durationDays: c.durationDays,
      instructions: c.instructions,
    }));
    setRxItems(mapped);
    setRxNotes(dictationNote ? `Voice note: ${dictationNote}` : "Digitized from clinician pad — verified by doctor.");
    showToast("Loaded extracted items into editable prescription form. Explicit approval still required.", "info");
  }

  async function handleSaveDraft(imgUrl: string, uploadedUrl?: string) {
    try {
      const draft = await savePadDraft({
        patientId: selectedPatientId,
        doctorId: doctor.id,
        imageDataUrl: imgUrl,
        uploadedImageUrl: uploadedUrl,
        notes: dictationNote,
        extracted: candidates,
      });
      setState(curr => ({
        ...curr,
        padDrafts: [draft, ...curr.padDrafts],
      }));
      showToast("Handwritten pad draft saved to database.", "success");
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : "Could not save draft.", "error");
    }
  }

  async function handleApprove() {
    setSaving(true);
    try {
      const valid = rxItems.filter(it => it.medicineName.trim() && it.strength.trim());
      const { nextState } = await approvePrescription(state, {
        patientId: selectedPatientId,
        doctorId: doctor.id,
        medicines: valid,
        clinicianNotes: rxNotes,
        source: "description-pad",
      });
      setState(nextState);
      showToast(`Confirmed prescription saved for ${patient.name} and synced to alarms & history.`, "success");
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : "Could not approve prescription.", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell
      tag="Service 5 · Role-Protected Description Pad"
      title="Digital Description & Prescription Pad"
      subtitle="Handwrite or upload notes, run simulated OCR review, and explicitly confirm before saving."
      requiredRole="doctor"
      breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Description Pad" }]}
    >
      <div className="bc-toolbar">
        <label className="bc-select-field">
          <span>Patient Chart</span>
          <select value={selectedPatientId} onChange={e => setSelectedPatientId(e.target.value)}>
            {state.profiles.map(p => (
              <option key={p.id} value={p.id}>{p.name} ({p.age}y)</option>
            ))}
          </select>
        </label>

        <div className="bc-toolbar-actions">
          <Button
            type="button"
            variant="sky"
            onClick={() => {
              setDictationNote("Continue Metformin SR 500 mg twice daily after meals; add Pantoprazole 40 mg before breakfast.");
              showToast("Simulated voice dictation captured.", "info");
            }}
          >
            <Mic size={15} aria-hidden="true" />Simulate Voice Dictation
          </Button>
          <Button type="button" disabled={digitizing} onClick={() => void handleDigitize()}>
            <Sparkles size={15} aria-hidden="true" />
            {digitizing ? "Digitizing…" : "Digitize Prescription"}
          </Button>
        </div>
      </div>

      <div className="bc-pad-mobile-tabs" role="tablist" aria-label="Workspace panels">
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === "write"}
          onClick={() => setMobileTab("write")}
        >
          1. Write / Upload Pad
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === "digitize"}
          onClick={() => setMobileTab("digitize")}
        >
          2. Digitize & Prescribe
        </button>
      </div>

      <div className="bc-pad-split">
        <div className={mobileTab === "write" ? "bc-pad-col is-active" : "bc-pad-col"}>
          <DescriptionCanvas onImageChange={setCanvasDataUrl} onSaveDraft={handleSaveDraft} />

          <div className="bc-card">
            <label htmlFor="pad-voice-note">
              <strong>Voice Dictation & Handwritten Summary Note</strong>
            </label>
            <textarea
              id="pad-voice-note"
              rows={2}
              value={dictationNote}
              onChange={e => setDictationNote(e.target.value)}
              placeholder="Combine spoken instructions with handwritten prescription notes…"
            />
            <p className="bc-muted">
              {canvasDataUrl ? "Canvas snapshot ready for simulated OCR." : "Write on pad or tap Sample Rx, then select Digitize Prescription."}
            </p>
          </div>
        </div>

        <div className={mobileTab === "digitize" ? "bc-pad-col is-active" : "bc-pad-col"}>
          {digitizing ? (
            <LoadingSkeleton rows={2} />
          ) : (
            candidates.length > 0 && (
              <section className="bc-card bc-ocr-review" aria-label="Simulated handwriting recognition review">
                <div className="bc-card-head">
                  <div>
                    <StatusBadge tone="warning">Simulated OCR · Never Auto-Approved</StatusBadge>
                    <h3>Extracted Prescription Review</h3>
                  </div>
                  <Button type="button" onClick={loadCandidatesIntoEditor}>
                    <Check size={15} aria-hidden="true" />Apply to Editor
                  </Button>
                </div>

                <div className="bc-ocr-list">
                  {candidates.map(cand => (
                    <div key={cand.id} className="bc-ocr-item">
                      <div className="bc-ocr-raw">Raw scan: “{cand.rawText}”</div>
                      <strong>
                        {cand.medicineName} {cand.strength} · {cand.frequency}
                      </strong>
                      {cand.uncertainWords.length > 0 && (
                        <div className="bc-uncertain-wrap">
                          <span className="bc-uncertain-flag">
                            <AlertTriangle size={13} aria-hidden="true" />Uncertain terms: {cand.uncertainWords.join(", ")}
                          </span>
                          <div className="bc-suggestion-chips">
                            <span>Corrections:</span>
                            {cand.suggestions.map(sug => (
                              <button
                                key={sug}
                                type="button"
                                className="bc-voice-chip"
                                onClick={() => applySuggestion(cand.id, sug)}
                              >
                                {sug}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )
          )}

          <PrescriptionEditor
            patientId={selectedPatientId}
            title="Structured Prescription Confirmation"
            items={rxItems}
            notes={rxNotes}
            onItemsChange={setRxItems}
            onNotesChange={setRxNotes}
            onApprove={handleApprove}
            saving={saving}
          />

          {state.padDrafts.length > 0 && (
            <section className="bc-card" aria-label="Saved drafts">
              <h4>Saved Pad Drafts ({state.padDrafts.length})</h4>
              <ul className="bc-log-list">
                {state.padDrafts.slice(0, 3).map(d => (
                  <li key={d.id}>
                    <span>Draft saved at {d.updatedAt}</span>
                    <StatusBadge tone="neutral">Pending Confirmation</StatusBadge>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </AppShell>
  );
}
