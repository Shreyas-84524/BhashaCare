import { getDb } from "./connection.js";
import type {
  AlarmHistoryEntry,
  AlarmPreferences,
  AppNotification,
  AppointmentBooking,
  ConsultationMessage,
  ConsultationSession,
  Department,
  DoctorProfile,
  DoctorSlot,
  DoctorStatus,
  DoseStatus,
  HistoryRecord,
  LanguageCode,
  MedicineDose,
  NotificationPreferences,
  OpdToken,
  PadDraft,
  PatientProfile,
  Prescription,
  SessionUser,
} from "../types/domain.js";

export function listPatientProfiles(): PatientProfile[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM patient_profiles ORDER BY CASE id WHEN 'pat-asha' THEN 0 WHEN 'pat-rohan' THEN 1 WHEN 'pat-meera' THEN 2 ELSE 3 END, created_at ASC")
    .all() as Array<Record<string, unknown>>;

  return rows.map(r => ({
    id: String(r.id),
    name: String(r.name),
    relation: String(r.relation),
    age: Number(r.age),
    gender: String(r.gender),
    bloodGroup: String(r.blood_group),
    preferredLanguage: String(r.preferred_language) as LanguageCode,
    conditions: JSON.parse(String(r.conditions_json)),
    allergies: JSON.parse(String(r.allergies_json)),
    geneticMarkers: r.genetic_markers_json ? JSON.parse(String(r.genetic_markers_json)) : [],
    emergencyContact: String(r.emergency_contact),
  }));
}

export function listDoctors(filters?: {
  department?: string;
  query?: string;
  language?: string;
}): DoctorProfile[] {
  const db = getDb();
  const docRows = db.prepare("SELECT * FROM doctors").all() as Array<Record<string, unknown>>;
  const slotRows = db
    .prepare("SELECT * FROM doctor_slots ORDER BY date ASC, time ASC")
    .all() as Array<Record<string, unknown>>;

  const slotsByDoctor = new Map<string, Record<string, DoctorSlot[]>>();
  for (const s of slotRows) {
    const docId = String(s.doctor_id);
    const date = String(s.date);
    if (!slotsByDoctor.has(docId)) slotsByDoctor.set(docId, {});
    const map = slotsByDoctor.get(docId)!;
    if (!map[date]) map[date] = [];
    map[date].push({
      id: `${date}-${String(s.time)}`,
      time: String(s.time),
      status: String(s.status) as "open" | "booked",
    });
  }

  const q = filters?.query?.trim().toLowerCase() ?? "";
  const dept = filters?.department?.trim();
  const lang = filters?.language?.trim();

  return docRows
    .map(r => ({
      id: String(r.id),
      name: String(r.name),
      department: String(r.department) as Department,
      specialization: String(r.specialization),
      experienceYears: Number(r.experience_years),
      languages: JSON.parse(String(r.languages_json)) as LanguageCode[],
      status: String(r.status) as DoctorStatus,
      waitMinutes: Number(r.wait_minutes),
      nextAvailable: String(r.next_available),
      room: String(r.room),
      slotsByDate: slotsByDoctor.get(String(r.id)) ?? {},
    }))
    .filter(doc => {
      if (dept && dept !== "All" && doc.department !== dept) return false;
      if (lang && lang !== "all" && !doc.languages.includes(lang as LanguageCode)) return false;
      if (q) {
        const hay = `${doc.name} ${doc.department} ${doc.specialization}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
}

export function listDoses(patientId?: string): MedicineDose[] {
  const db = getDb();
  const rows = (
    patientId
      ? db.prepare("SELECT * FROM medicine_doses WHERE patient_id = ? ORDER BY scheduled_time ASC").all(patientId)
      : db.prepare("SELECT * FROM medicine_doses ORDER BY scheduled_time ASC").all()
  ) as Array<Record<string, unknown>>;

  return rows.map(r => ({
    id: String(r.id),
    patientId: String(r.patient_id),
    prescriptionId: String(r.prescription_id),
    medicineName: String(r.medicine_name),
    strength: String(r.strength),
    dosage: String(r.dosage),
    timingSlot: String(r.timing_slot) as MedicineDose["timingSlot"],
    scheduledTime: String(r.scheduled_time),
    durationDays: Number(r.duration_days),
    dayNumber: Number(r.day_number),
    status: String(r.status) as DoseStatus,
    alarmEnabled: Boolean(Number(r.alarm_enabled)),
    appearance: JSON.parse(String(r.appearance_json)),
    instructions: String(r.instructions),
    regionalInstruction: JSON.parse(String(r.regional_instruction_json)),
    prescribedBy: String(r.prescribed_by),
  }));
}

export function listAlarmHistory(patientId?: string): AlarmHistoryEntry[] {
  const db = getDb();
  const rows = (
    patientId
      ? db.prepare("SELECT * FROM alarm_history WHERE patient_id = ? ORDER BY rowid DESC LIMIT 30").all(patientId)
      : db.prepare("SELECT * FROM alarm_history ORDER BY rowid DESC LIMIT 30").all()
  ) as Array<Record<string, unknown>>;

  return rows.map(r => ({
    id: String(r.id),
    doseId: String(r.dose_id),
    medicineName: String(r.medicine_name),
    scheduledTime: String(r.scheduled_time),
    action: String(r.action) as DoseStatus,
    actedAt: String(r.acted_at),
    viaVoice: Boolean(Number(r.via_voice)),
  }));
}

export function listNotifications(patientId?: string): AppNotification[] {
  const db = getDb();
  const rows = (
    patientId
      ? db.prepare("SELECT * FROM notifications WHERE patient_id = ? ORDER BY rowid DESC").all(patientId)
      : db.prepare("SELECT * FROM notifications ORDER BY rowid DESC").all()
  ) as Array<Record<string, unknown>>;

  return rows.map(r => ({
    id: String(r.id),
    patientId: String(r.patient_id),
    category: String(r.category) as AppNotification["category"],
    kind: String(r.kind) as AppNotification["kind"],
    title: String(r.title),
    message: String(r.message),
    regionalPreview: JSON.parse(String(r.regional_preview_json)),
    timestamp: String(r.timestamp_label),
    read: Boolean(Number(r.read)),
    actionLabel: r.action_label ? String(r.action_label) : undefined,
    actionHref: r.action_href ? String(r.action_href) : undefined,
  }));
}

export function listBookings(): AppointmentBooking[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM bookings ORDER BY created_at DESC").all() as Array<Record<string, unknown>>;
  return rows.map(r => ({
    id: String(r.id),
    reference: String(r.reference),
    doctorId: String(r.doctor_id),
    doctorName: String(r.doctor_name),
    department: String(r.department) as Department,
    patientId: String(r.patient_id),
    patientName: String(r.patient_name),
    date: String(r.date),
    time: String(r.time),
    reason: String(r.reason),
    createdAt: String(r.created_at),
  }));
}

export function getLatestOpdToken(): OpdToken | null {
  const db = getDb();
  const r = db
    .prepare("SELECT * FROM opd_tokens ORDER BY rowid DESC LIMIT 1")
    .get() as Record<string, unknown> | undefined;
  if (!r) return null;
  return {
    tokenNumber: String(r.token_number),
    doctorId: String(r.doctor_id),
    doctorName: String(r.doctor_name),
    department: String(r.department) as Department,
    room: String(r.room),
    date: String(r.date),
    time: String(r.time),
    queuePosition: Number(r.queue_position),
    estimatedWaitMinutes: Number(r.estimated_wait_minutes),
  };
}

export function listPrescriptions(patientId?: string): Prescription[] {
  const db = getDb();
  const rows = (
    patientId
      ? db.prepare("SELECT * FROM prescriptions WHERE patient_id = ? ORDER BY date DESC, rowid DESC").all(patientId)
      : db.prepare("SELECT * FROM prescriptions ORDER BY date DESC, rowid DESC").all()
  ) as Array<Record<string, unknown>>;

  return rows.map(r => ({
    id: String(r.id),
    patientId: String(r.patient_id),
    doctorId: String(r.doctor_id),
    doctorName: String(r.doctor_name),
    department: String(r.department) as Department,
    date: String(r.date),
    status: String(r.status) as "draft" | "approved",
    medicines: JSON.parse(String(r.medicines_json)),
    clinicianNotes: String(r.clinician_notes),
    source: String(r.source) as "doctor-workspace" | "description-pad",
  }));
}

export function listHistory(patientId?: string): HistoryRecord[] {
  const db = getDb();
  const rows = (
    patientId
      ? db
          .prepare(
            "SELECT * FROM history_records WHERE patient_id = ? AND (approved_for_patient = 1 OR source = 'patient-reported') ORDER BY date DESC, rowid DESC",
          )
          .all(patientId)
      : db
          .prepare(
            "SELECT * FROM history_records WHERE approved_for_patient = 1 OR source = 'patient-reported' ORDER BY date DESC, rowid DESC",
          )
          .all()
  ) as Array<Record<string, unknown>>;

  return rows.map(r => ({
    id: String(r.id),
    patientId: String(r.patient_id),
    kind: String(r.kind) as HistoryRecord["kind"],
    date: String(r.date),
    title: String(r.title),
    doctorName: r.doctor_name ? String(r.doctor_name) : undefined,
    department: r.department ? (String(r.department) as Department) : undefined,
    summary: String(r.summary),
    details: String(r.details),
    source: String(r.source) as HistoryRecord["source"],
    approvedForPatient: Boolean(Number(r.approved_for_patient)),
    prescriptionId: r.prescription_id ? String(r.prescription_id) : undefined,
  }));
}

export function listConsultations(): ConsultationSession[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM consultations").all() as Array<Record<string, unknown>>;
  const msgRows = db
    .prepare("SELECT * FROM consultation_messages ORDER BY rowid ASC")
    .all() as Array<Record<string, unknown>>;

  const msgMap = new Map<string, ConsultationMessage[]>();
  for (const m of msgRows) {
    const cid = String(m.consultation_id);
    if (!msgMap.has(cid)) msgMap.set(cid, []);
    msgMap.get(cid)!.push({
      id: String(m.id),
      speaker: String(m.speaker) as "patient" | "doctor",
      originalText: String(m.original_text),
      originalLang: String(m.original_lang) as LanguageCode,
      translatedText: String(m.translated_text),
      targetLang: String(m.target_lang) as LanguageCode,
      uncertain: Boolean(Number(m.uncertain)),
      timestamp: String(m.timestamp_label),
    });
  }

  return rows.map(r => ({
    id: String(r.id),
    patientId: String(r.patient_id),
    doctorId: String(r.doctor_id),
    scheduledTime: String(r.scheduled_time),
    queueStatus: String(r.queue_status) as ConsultationSession["queueStatus"],
    urgent: Boolean(Number(r.urgent)),
    symptomSummaryConfirmed: String(r.symptom_summary_confirmed),
    aiDraftSummary: String(r.ai_draft_summary),
    doctorNotes: String(r.doctor_notes),
    timeline: JSON.parse(String(r.timeline_json)),
    statements: msgMap.get(String(r.id)) ?? [],
  }));
}

export function listPadDrafts(): PadDraft[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM pad_drafts ORDER BY rowid DESC").all() as Array<Record<string, unknown>>;
  return rows.map(r => ({
    id: String(r.id),
    patientId: String(r.patient_id),
    doctorId: String(r.doctor_id),
    updatedAt: String(r.updated_at),
    imageDataUrl: String(r.image_data_url),
    uploadedImageUrl: r.uploaded_image_url ? String(r.uploaded_image_url) : undefined,
    notes: String(r.notes),
    extracted: JSON.parse(String(r.extracted_json)),
    confirmed: Boolean(Number(r.confirmed)),
  }));
}

export function getUserPreferences(user: SessionUser): {
  language: LanguageCode;
  alarmPrefs: AlarmPreferences;
  notificationPrefs: NotificationPreferences;
  activePatientId: string;
  activeDoctorId: string;
} {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM user_preferences WHERE user_id = ?")
    .get(user.id) as Record<string, unknown> | undefined;

  if (!row) {
    return {
      language: user.role === "doctor" ? "en" : "hi",
      alarmPrefs: { sound: "soft-chime", language: user.role === "doctor" ? "en" : "hi", snoozeMinutes: 10 },
      notificationPrefs: { inApp: true, browser: false, whatsapp: false, spokenAlerts: true },
      activePatientId: user.patientProfileId ?? "pat-asha",
      activeDoctorId: user.doctorId ?? "doc-kulkarni",
    };
  }

  return {
    language: String(row.language) as LanguageCode,
    alarmPrefs: JSON.parse(String(row.alarm_prefs_json)),
    notificationPrefs: JSON.parse(String(row.notification_prefs_json)),
    activePatientId: String(row.active_patient_id),
    activeDoctorId: String(row.active_doctor_id),
  };
}

export function getWorkspaceState(user: SessionUser) {
  const prefs = getUserPreferences(user);
  const isDoctor = user.role === "doctor";

  return {
    session: user,
    language: prefs.language,
    activePatientId: prefs.activePatientId,
    activeDoctorId: prefs.activeDoctorId,
    profiles: listPatientProfiles(),
    doctors: listDoctors(),
    doses: listDoses(),
    alarmHistory: listAlarmHistory(),
    alarmPrefs: prefs.alarmPrefs,
    notifications: listNotifications(),
    notificationPrefs: prefs.notificationPrefs,
    appointments: listBookings(),
    opdToken: getLatestOpdToken(),
    consultations: isDoctor ? listConsultations() : [],
    prescriptions: listPrescriptions(),
    history: listHistory(),
    padDrafts: isDoctor ? listPadDrafts() : [],
  };
}
