"use client";

import { useEffect, useMemo, useState } from "react";
import { Calendar, Search } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { BookingModal, DoctorCard, OpdTokenCard } from "@/components/doctor-availability-parts";
import { EmptyState, ErrorState, LoadingSkeleton } from "@/components/ui/states";
import { VoiceAssistant } from "@/components/voice-assistant";
import { clinicToday } from "@/lib/appointments";
import { DEPARTMENTS } from "@/lib/mock-data";
import { bookAppointment, getDoctors } from "@/lib/services";
import { useAppStore } from "@/lib/store";
import type { Department, DoctorProfile, DoctorSlot } from "@/lib/types";

export default function DoctorAvailabilityPage() {
  const { state, hydrated, setState, showToast } = useAppStore();
  const [department, setDepartment] = useState<Department | "All">("All");
  const [query, setQuery] = useState("");
  const [selectedDate, setSelectedDate] = useState(() => clinicToday());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pendingSlot, setPendingSlot] = useState<{ doctor: DoctorProfile; slot: DoctorSlot } | null>(null);
  const [bookingBusy, setBookingBusy] = useState(false);

  const dateChoices = useMemo(() => {
    const firstDoc = state.doctors[0];
    return firstDoc ? Object.keys(firstDoc.slotsByDate).sort() : [clinicToday()];
  }, [state.doctors]);

  async function refreshDoctors() {
    setLoading(true);
    setError("");
    try {
      await getDoctors(state, { department, query });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load availability.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!hydrated) return;
    void refreshDoctors();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  const filteredDoctors = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.doctors.filter(doc => {
      if (department !== "All" && doc.department !== department) return false;
      if (q) {
        const hay = `${doc.name} ${doc.department} ${doc.specialization}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.doctors, department, query]);

  async function handleConfirmBooking(patientId: string, reason: string) {
    if (!pendingSlot) return;
    setBookingBusy(true);
    try {
      const { booking, nextState } = await bookAppointment(state, {
        doctorId: pendingSlot.doctor.id,
        patientId,
        date: selectedDate,
        time: pendingSlot.slot.time,
        reason,
      });
      setState(nextState);
      setPendingSlot(null);
      showToast(`Confirmed ${booking.reference} with ${booking.doctorName} at ${booking.time}.`, "success");
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : "Booking failed.", "error");
    } finally {
      setBookingBusy(false);
    }
  }

  function handleAdvanceQueue() {
    setState(curr => {
      if (!curr.opdToken) return curr;
      const nextPos = Math.max(1, curr.opdToken.queuePosition - 1);
      const nextWait = nextPos === 1 ? 3 : Math.max(5, curr.opdToken.estimatedWaitMinutes - 5);
      return {
        ...curr,
        opdToken: { ...curr.opdToken, queuePosition: nextPos, estimatedWaitMinutes: nextWait },
      };
    });
    showToast("Live OPD queue updated.", "info");
  }

  return (
    <AppShell
      tag="Service 4 · Live Doctor Availability"
      title="Doctor Availability & Booking"
      subtitle="Live department schedules, wait times, voice search, and OPD token tracking."
      breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Doctor Availability" }]}
    >
      {state.opdToken && (
        <OpdTokenCard token={state.opdToken} language={state.language} onAdvanceQueue={handleAdvanceQueue} />
      )}

      <VoiceAssistant
        compact
        autoNavigate={false}
        title="Voice Doctor Search"
        sampleCommands={["Cardiology", "General Medicine", "Available doctor", "Pediatrics"]}
        onTranscriptAction={transcript => {
          const q = transcript.toLowerCase();
          const matchedDept = DEPARTMENTS.find(d => q.includes(d.toLowerCase()));
          if (matchedDept) {
            setDepartment(matchedDept);
            setQuery("");
            return `Filtered doctors by ${matchedDept}.`;
          }
          if (q.includes("available")) {
            setDepartment("All");
            setQuery("");
            const count = state.doctors.filter(d => d.status === "available").length;
            return `${count} doctors are currently available for consultation.`;
          }
          setQuery(transcript);
          return `Searched availability for “${transcript}”.`;
        }}
      />

      <div className="bc-toolbar">
        <label className="bc-search-box">
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search doctor name or specialty…"
            aria-label="Search doctors"
          />
        </label>

        <label className="bc-select-field">
          <span>
            <Calendar size={14} aria-hidden="true" /> Appointment Date
          </span>
          <select value={selectedDate} onChange={e => setSelectedDate(e.target.value)}>
            {dateChoices.map(d => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="bc-filter-pills bc-dept-pills" role="group" aria-label="Filter by department">
        <button type="button" aria-pressed={department === "All"} onClick={() => setDepartment("All")}>
          All Departments
        </button>
        {DEPARTMENTS.map(dept => (
          <button key={dept} type="button" aria-pressed={department === dept} onClick={() => setDepartment(dept)}>
            {dept}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : error ? (
        <ErrorState message={error} onRetry={refreshDoctors} />
      ) : filteredDoctors.length === 0 ? (
        <EmptyState
          title="No doctors match your search"
          description="Try choosing All Departments or clearing your search filter."
        />
      ) : (
        <div className="bc-doctor-grid">
          {filteredDoctors.map(doc => (
            <DoctorCard
              key={doc.id}
              doctor={doc}
              selectedDate={selectedDate}
              onPickSlot={(doctor, slot) => setPendingSlot({ doctor, slot })}
            />
          ))}
        </div>
      )}

      <BookingModal
        open={Boolean(pendingSlot)}
        doctor={pendingSlot?.doctor ?? null}
        slot={pendingSlot?.slot ?? null}
        date={selectedDate}
        profiles={state.profiles}
        activePatientId={state.activePatientId}
        pending={bookingBusy}
        onCancel={() => setPendingSlot(null)}
        onConfirm={(patientId, reason) => void handleConfirmBooking(patientId, reason)}
      />
    </AppShell>
  );
}
