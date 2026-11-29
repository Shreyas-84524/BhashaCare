"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, FileCheck2, UserCheck } from "lucide-react";
import { AudioPlayback } from "@/components/audio-playback";
import { StatusBadge, type BadgeTone } from "@/components/ui/states";
import type { HistoryKind, HistoryRecord, LanguageCode } from "@/lib/types";

const KIND_META: Record<HistoryKind, { label: string; tone: BadgeTone }> = {
  consultation: { label: "Consultation", tone: "info" },
  prescription: { label: "Prescription", tone: "success" },
  procedure: { label: "Procedure", tone: "warning" },
  "patient-update": { label: "Patient Update", tone: "neutral" },
};

export function PatientHistoryTimeline({
  records,
  language,
}: {
  records: HistoryRecord[];
  language: LanguageCode;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(records[0]?.id ?? null);

  return (
    <div className="bc-history-timeline">
      {records.map(record => {
        const meta = KIND_META[record.kind];
        const expanded = expandedId === record.id;
        const doctorConfirmed = record.source === "doctor-confirmed";

        return (
          <article key={record.id} className="bc-history-item" aria-label={record.title}>
            <div className="bc-history-head">
              <div className="bc-history-badges">
                <time className="bc-history-date">{record.date}</time>
                <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
                <StatusBadge tone={doctorConfirmed ? "success" : "warning"}>
                  {doctorConfirmed ? (
                    <>
                      <FileCheck2 size={12} aria-hidden="true" />Doctor Confirmed
                    </>
                  ) : (
                    <>
                      <UserCheck size={12} aria-hidden="true" />Patient Reported (Unverified)
                    </>
                  )}
                </StatusBadge>
              </div>
              <button
                type="button"
                className="bc-expand-btn"
                aria-expanded={expanded}
                onClick={() => setExpandedId(expanded ? null : record.id)}
              >
                <span>{expanded ? "Hide details" : "View details"}</span>
                {expanded ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
              </button>
            </div>

            <h3>{record.title}</h3>
            {(record.doctorName || record.department) && (
              <p className="bc-muted">
                {record.doctorName}
                {record.department ? ` · ${record.department}` : ""}
              </p>
            )}
            <p className="bc-history-summary">{record.summary}</p>

            {expanded && (
              <div className="bc-history-details">
                <p>{record.details}</p>
                <AudioPlayback text={`${record.title}. ${record.summary} ${record.details}`} language={language} label="Listen to record" compact />
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
