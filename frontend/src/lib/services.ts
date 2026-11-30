import { apiFetch } from "@/lib/api";
import { parseVoiceCommand } from "@/lib/languages";
import type {
  AlarmHistoryEntry,
  AppNotification,
  AppState,
  AppointmentBooking,
  ConsultationMessage,
  ConsultationSession,
  Department,
  DoctorProfile,
  DoctorSlot,
  DoctorStatus,
  DoseStatus,
  ExtractedMedicineCandidate,
  HistoryRecord,
  LanguageCode,
  MedicineDose,
  OpdToken,
  PadDraft,
  Prescription,
  PrescriptionItem,
  SafetyCheckReport,
} from "@/lib/types";

function guardSimulatedFailure(state: AppState): void {
  if (state.mockConfig.failNextRequest) {
    throw new Error("Simulated service interruption. Please retry.");
  }
}

export async function getPatientHistory(state: AppState, patientId: string): Promise<HistoryRecord[]> {
  guardSimulatedFailure(state);
  const res = await apiFetch<{ history: HistoryRecord[] }>(
    `/api/patients/${encodeURIComponent(patientId)}/history`,
  );
  return res.history;
}

export async function addPatientSymptom(patientId: string, summary: string): Promise<HistoryRecord> {
  const res = await apiFetch<{ record: HistoryRecord }>(
    `/api/patients/${encodeURIComponent(patientId)}/history/symptoms`,
    {
      method: "POST",
      body: JSON.stringify({ summary }),
    },
  );
  return res.record;
}

export async function getDoctors(
  state: AppState,
  filters?: { department?: Department | "All"; query?: string; language?: LanguageCode | "all" },
): Promise<DoctorProfile[]> {
  guardSimulatedFailure(state);
  const params = new URLSearchParams();
  if (filters?.department && filters.department !== "All") params.set("department", filters.department);
  if (filters?.query?.trim()) params.set("query", filters.query.trim());
  if (filters?.language && filters.language !== "all") params.set("language", filters.language);
  const qs = params.toString();
  const res = await apiFetch<{ doctors: DoctorProfile[] }>(`/api/doctors${qs ? `?${qs}` : ""}`);
  return res.doctors;
}

export async function getDoctorAvailability(
  state: AppState,
  doctorId: string,
  date: string,
): Promise<{ status: DoctorStatus; waitMinutes: number; slots: DoctorSlot[] }> {
  guardSimulatedFailure(state);
  return apiFetch(`/api/doctors/${encodeURIComponent(doctorId)}/availability?date=${encodeURIComponent(date)}`);
}

export async function bookAppointment(
  state: AppState,
  input: { doctorId: string; patientId: string; date: string; time: string; reason: string },
): Promise<{ booking: AppointmentBooking; notification: AppNotification; nextState: AppState }> {
  guardSimulatedFailure(state);
  const res = await apiFetch<{
    booking: AppointmentBooking;
    opdToken: OpdToken;
    notification: AppNotification;
  }>("/api/bookings", {
    method: "POST",
    body: JSON.stringify(input),
  });

  const nextDoctors = state.doctors.map(d => {
    if (d.id !== input.doctorId) return d;
    const updatedSlots = (d.slotsByDate[input.date] ?? []).map(slot =>
      slot.time === input.time ? { ...slot, status: "booked" as const } : slot,
    );
    const nextOpen = updatedSlots.find(s => s.status === "open")?.time ?? d.nextAvailable;
    return {
      ...d,
      nextAvailable: nextOpen,
      slotsByDate: { ...d.slotsByDate, [input.date]: updatedSlots },
    };
  });

  const nextState: AppState = {
    ...state,
    doctors: nextDoctors,
    appointments: [res.booking, ...state.appointments],
    opdToken: res.opdToken,
    notifications: [res.notification, ...state.notifications],
  };

  return { booking: res.booking, notification: res.notification, nextState };
}

export async function advanceOpdQueue(): Promise<OpdToken | null> {
  const res = await apiFetch<{ opdToken: OpdToken | null }>("/api/opd-token/advance", {
    method: "POST",
  });
  return res.opdToken;
}

export async function getPrescriptions(state: AppState, patientId: string): Promise<Prescription[]> {
  guardSimulatedFailure(state);
  const res = await apiFetch<{ prescriptions: Prescription[] }>(
    `/api/patients/${encodeURIComponent(patientId)}/prescriptions`,
  );
  return res.prescriptions;
}

export async function checkPrescriptionSafety(
  patientId: string,
  medicines: Array<Pick<PrescriptionItem, "medicineName" | "strength">>,
): Promise<SafetyCheckReport> {
  return apiFetch<SafetyCheckReport>("/api/prescriptions/safety-check", {
    method: "POST",
    body: JSON.stringify({ patientId, medicines }),
  });
}

export async function approvePrescription(
  state: AppState,
  input: {
    patientId: string;
    doctorId: string;
    medicines: PrescriptionItem[];
    clinicianNotes: string;
    source: "doctor-workspace" | "description-pad";
  },
): Promise<{ prescription: Prescription; nextState: AppState }> {
  guardSimulatedFailure(state);
  const res = await apiFetch<{
    prescription: Prescription;
    doses: MedicineDose[];
    historyItem: HistoryRecord;
    notification: AppNotification;
  }>("/api/prescriptions", {
    method: "POST",
    body: JSON.stringify(input),
  });

  const nextState: AppState = {
    ...state,
    prescriptions: [res.prescription, ...state.prescriptions],
    doses: [...state.doses, ...res.doses],
    history: [res.historyItem, ...state.history],
    notifications: [res.notification, ...state.notifications],
  };

  return { prescription: res.prescription, nextState };
}

export async function getMedicineSchedule(state: AppState, patientId: string): Promise<MedicineDose[]> {
  guardSimulatedFailure(state);
  const res = await apiFetch<{ doses: MedicineDose[] }>(
    `/api/patients/${encodeURIComponent(patientId)}/doses`,
  );
  return res.doses;
}

export async function getAlarmHistory(patientId: string): Promise<AlarmHistoryEntry[]> {
  const res = await apiFetch<{ alarmHistory: AlarmHistoryEntry[] }>(
    `/api/patients/${encodeURIComponent(patientId)}/alarm-history`,
  );
  return res.alarmHistory;
}

export async function updateMedicineStatus(
  state: AppState,
  doseId: string,
  status: DoseStatus,
  viaVoice = false,
): Promise<AppState> {
  guardSimulatedFailure(state);
  const res = await apiFetch<{ dose: MedicineDose; alarmHistoryEntry: AlarmHistoryEntry }>(
    `/api/doses/${encodeURIComponent(doseId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status, viaVoice }),
    },
  );

  return {
    ...state,
    doses: state.doses.map(d => (d.id === doseId ? res.dose : d)),
    alarmHistory: [res.alarmHistoryEntry, ...state.alarmHistory],
  };
}

export async function toggleDoseAlarm(doseId: string, alarmEnabled: boolean): Promise<void> {
  await apiFetch(`/api/doses/${encodeURIComponent(doseId)}/alarm`, {
    method: "PATCH",
    body: JSON.stringify({ alarmEnabled }),
  });
}

export async function getNotifications(state: AppState, patientId: string): Promise<AppNotification[]> {
  guardSimulatedFailure(state);
  const res = await apiFetch<{ notifications: AppNotification[] }>(
    `/api/patients/${encodeURIComponent(patientId)}/notifications`,
  );
  return res.notifications;
}

export async function markNotificationAsRead(state: AppState, notificationId: string): Promise<AppState> {
  guardSimulatedFailure(state);
  await apiFetch(`/api/notifications/${encodeURIComponent(notificationId)}/read`, {
    method: "PATCH",
  });
  return {
    ...state,
    notifications: state.notifications.map(n => (n.id === notificationId ? { ...n, read: true } : n)),
  };
}

export async function markAllNotificationsRead(patientId: string): Promise<void> {
  await apiFetch(`/api/patients/${encodeURIComponent(patientId)}/notifications/read-all`, {
    method: "POST",
  });
}

export async function simulateNotification(
  patientId: string,
  kind: "missed" | "caregiver" | "upcoming",
): Promise<AppNotification> {
  const res = await apiFetch<{ notification: AppNotification }>(
    `/api/patients/${encodeURIComponent(patientId)}/notifications/simulate`,
    {
      method: "POST",
      body: JSON.stringify({ kind }),
    },
  );
  return res.notification;
}

export async function updateConsultation(
  consultationId: string,
  patch: { queueStatus?: "waiting" | "in-progress" | "completed"; doctorNotes?: string },
): Promise<ConsultationSession> {
  const res = await apiFetch<{ consultation: ConsultationSession }>(
    `/api/consultations/${encodeURIComponent(consultationId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(patch),
    },
  );
  return res.consultation;
}

export async function addConsultationMessage(
  consultationId: string,
  payload: Omit<ConsultationMessage, "id" | "timestamp">,
): Promise<ConsultationMessage> {
  const res = await apiFetch<{ message: ConsultationMessage }>(
    `/api/consultations/${encodeURIComponent(consultationId)}/messages`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
  return res.message;
}

export async function savePadDraft(payload: {
  patientId: string;
  doctorId: string;
  imageDataUrl: string;
  uploadedImageUrl?: string;
  notes: string;
  extracted: ExtractedMedicineCandidate[];
}): Promise<PadDraft> {
  const res = await apiFetch<{ draft: PadDraft }>("/api/pad-drafts", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.draft;
}

export async function transcribeAudio(
  state: AppState,
  mockTranscript: string,
  language: LanguageCode,
): Promise<{ transcript: string; simulated: true; languageName: string; command: ReturnType<typeof parseVoiceCommand> }> {
  guardSimulatedFailure(state);
  return apiFetch("/api/voice/transcribe", {
    method: "POST",
    body: JSON.stringify({ transcript: mockTranscript, language }),
  });
}

export async function translateMessage(
  state: AppState,
  text: string,
  fromLang: LanguageCode,
  toLang: LanguageCode,
): Promise<{ translatedText: string; uncertain: boolean; simulated: boolean }> {
  guardSimulatedFailure(state);
  return apiFetch("/api/voice/translate", {
    method: "POST",
    body: JSON.stringify({ text, fromLang, toLang }),
  });
}

export async function digitizePrescription(
  state: AppState,
  hintText = "",
  imageDataUrl?: string,
): Promise<{ candidates: ExtractedMedicineCandidate[]; simulated: true }> {
  guardSimulatedFailure(state);
  return apiFetch("/api/ocr/prescription", {
    method: "POST",
    body: JSON.stringify({ hintText, imageDataUrl }),
  });
}
