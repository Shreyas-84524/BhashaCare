export type LanguageCode = "en" | "hi" | "mr" | "gu" | "bho" | "pa";

export type UserRole = "patient" | "doctor";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  patientProfileId?: string;
  doctorId?: string;
};

export type PatientProfile = {
  id: string;
  name: string;
  relation: string;
  age: number;
  gender: string;
  bloodGroup: string;
  preferredLanguage: LanguageCode;
  conditions: string[];
  allergies: string[];
  geneticMarkers?: string[];
  emergencyContact: string;
};

export type SafetyAlert = {
  id: string;
  medicineName: string;
  severity: "high" | "medium";
  category: "pharmacogenomics" | "allergy" | "interaction" | "condition";
  title: string;
  reason: string;
  guideline?: string;
  alternatives: string[];
};

export type SafetyCheckReport = {
  safe: boolean;
  checkedLayers: {
    conditionsCount: number;
    allergiesCount: number;
    activeMedicationsCount: number;
    geneticMarkers: string[];
  };
  alerts: SafetyAlert[];
  checkedAt: string;
};

export type TimingSlot = "morning" | "afternoon" | "evening" | "night";
export type DoseStatus = "taken" | "pending" | "snoozed" | "skipped";
export type AlarmSound = "soft-chime" | "classic-bell" | "gentle-pulse";

export type MedicineAppearance = {
  shape: "oval" | "round" | "capsule";
  color: string;
  accentColor?: string;
  description: string;
  illustrative: true;
};

export type MedicineDose = {
  id: string;
  patientId: string;
  prescriptionId: string;
  medicineName: string;
  strength: string;
  dosage: string;
  timingSlot: TimingSlot;
  scheduledTime: string; // HH:MM (24h)
  durationDays: number;
  dayNumber: number;
  status: DoseStatus;
  alarmEnabled: boolean;
  appearance: MedicineAppearance;
  instructions: string;
  regionalInstruction: Record<LanguageCode, string>;
  prescribedBy: string;
};

export type AlarmHistoryEntry = {
  id: string;
  doseId: string;
  medicineName: string;
  scheduledTime: string;
  action: DoseStatus;
  actedAt: string;
  viaVoice?: boolean;
};

export type AlarmPreferences = {
  sound: AlarmSound;
  language: LanguageCode;
  snoozeMinutes: number;
};

export type NotificationCategory = "medicines" | "appointments" | "follow-up";
export type NotificationKind =
  | "upcoming"
  | "missed"
  | "prescription"
  | "appointment"
  | "follow-up"
  | "caregiver";

export type AppNotification = {
  id: string;
  patientId: string;
  category: NotificationCategory;
  kind: NotificationKind;
  title: string;
  message: string;
  regionalPreview: Record<LanguageCode, string>;
  timestamp: string;
  read: boolean;
  actionLabel?: string;
  actionHref?: string;
};

export type NotificationPreferences = {
  inApp: boolean;
  browser: boolean;
  whatsapp: boolean;
  spokenAlerts: boolean;
};

export type Department =
  | "General Medicine"
  | "Cardiology"
  | "Orthopedics"
  | "Pediatrics"
  | "Gynecology"
  | "Dialysis"
  | "Chemotherapy"
  | "Physiotherapy"
  | "Radiology";

export type DoctorStatus =
  | "available"
  | "in-consultation"
  | "on-break"
  | "off-duty"
  | "emergency";

export type DoctorSlot = {
  id: string;
  time: string;
  status: "open" | "booked";
};

export type DoctorProfile = {
  id: string;
  name: string;
  department: Department;
  specialization: string;
  experienceYears: number;
  languages: LanguageCode[];
  status: DoctorStatus;
  waitMinutes: number;
  nextAvailable: string;
  room: string;
  slotsByDate: Record<string, DoctorSlot[]>;
};

export type AppointmentBooking = {
  id: string;
  reference: string;
  doctorId: string;
  doctorName: string;
  department: Department;
  patientId: string;
  patientName: string;
  date: string;
  time: string;
  reason: string;
  createdAt: string;
};

export type OpdToken = {
  tokenNumber: string;
  doctorId: string;
  doctorName: string;
  department: Department;
  room: string;
  date: string;
  time: string;
  queuePosition: number;
  estimatedWaitMinutes: number;
};

export type PrescriptionItem = {
  id: string;
  medicineName: string;
  strength: string;
  dosage: string;
  frequency: string;
  timingSlot: TimingSlot;
  scheduledTime: string;
  durationDays: number;
  instructions: string;
};

export type Prescription = {
  id: string;
  patientId: string;
  doctorId: string;
  doctorName: string;
  department: Department;
  date: string;
  status: "draft" | "approved";
  medicines: PrescriptionItem[];
  clinicianNotes: string;
  source: "doctor-workspace" | "description-pad";
};

export type ConsultationMessage = {
  id: string;
  speaker: "patient" | "doctor";
  originalText: string;
  originalLang: LanguageCode;
  translatedText: string;
  targetLang: LanguageCode;
  uncertain?: boolean;
  timestamp: string;
};

export type ConsultationSession = {
  id: string;
  patientId: string;
  doctorId: string;
  scheduledTime: string;
  queueStatus: "waiting" | "in-progress" | "completed";
  urgent: boolean;
  symptomSummaryConfirmed: string;
  aiDraftSummary: string;
  doctorNotes: string;
  timeline: string[];
  statements: ConsultationMessage[];
};

export type HistoryKind =
  | "consultation"
  | "prescription"
  | "procedure"
  | "patient-update";

export type HistoryRecord = {
  id: string;
  patientId: string;
  kind: HistoryKind;
  date: string;
  title: string;
  doctorName?: string;
  department?: Department;
  summary: string;
  details: string;
  source: "doctor-confirmed" | "patient-reported";
  approvedForPatient: boolean;
  prescriptionId?: string;
};

export type ExtractedMedicineCandidate = {
  id: string;
  rawText: string;
  medicineName: string;
  strength: string;
  dosage: string;
  frequency: string;
  timingSlot: TimingSlot;
  scheduledTime: string;
  durationDays: number;
  instructions: string;
  uncertainWords: string[];
  suggestions: string[];
};

export type PadDraft = {
  id: string;
  patientId: string;
  doctorId: string;
  updatedAt: string;
  imageDataUrl: string;
  uploadedImageUrl?: string;
  notes: string;
  extracted: ExtractedMedicineCandidate[];
  confirmed: boolean;
};

export type MockConfig = {
  latencyMs: number;
  failNextRequest: boolean;
};

export type AppState = {
  session: SessionUser | null;
  language: LanguageCode;
  activePatientId: string;
  activeDoctorId: string;
  profiles: PatientProfile[];
  doctors: DoctorProfile[];
  doses: MedicineDose[];
  alarmHistory: AlarmHistoryEntry[];
  alarmPrefs: AlarmPreferences;
  notifications: AppNotification[];
  notificationPrefs: NotificationPreferences;
  appointments: AppointmentBooking[];
  opdToken: OpdToken | null;
  consultations: ConsultationSession[];
  prescriptions: Prescription[];
  history: HistoryRecord[];
  padDrafts: PadDraft[];
  mockConfig: MockConfig;
};
