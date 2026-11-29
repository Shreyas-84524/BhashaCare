import { clinicToday } from "@/lib/appointments";
import { getLanguageOption, parseVoiceCommand } from "@/lib/languages";
import type {
  AppNotification,
  AppState,
  AppointmentBooking,
  Department,
  DoctorProfile,
  DoctorSlot,
  DoctorStatus,
  DoseStatus,
  ExtractedMedicineCandidate,
  HistoryRecord,
  LanguageCode,
  MedicineDose,
  Prescription,
  PrescriptionItem,
} from "@/lib/types";

async function simulateNetwork(state: AppState): Promise<void> {
  const ms = Math.max(0, state.mockConfig.latencyMs);
  if (ms > 0) {
    await new Promise(resolve => setTimeout(resolve, ms));
  }
  if (state.mockConfig.failNextRequest) {
    throw new Error("Simulated service interruption. Please retry.");
  }
}

export async function getPatientHistory(state: AppState, patientId: string): Promise<HistoryRecord[]> {
  await simulateNetwork(state);
  return state.history
    .filter(item => item.patientId === patientId && (item.approvedForPatient || item.source === "patient-reported"))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export async function getDoctors(
  state: AppState,
  filters?: { department?: Department | "All"; query?: string; language?: LanguageCode | "all" },
): Promise<DoctorProfile[]> {
  await simulateNetwork(state);
  const q = filters?.query?.trim().toLowerCase() ?? "";
  return state.doctors.filter(doc => {
    if (filters?.department && filters.department !== "All" && doc.department !== filters.department) return false;
    if (filters?.language && filters.language !== "all" && !doc.languages.includes(filters.language)) return false;
    if (q) {
      const hay = `${doc.name} ${doc.department} ${doc.specialization}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export async function getDoctorAvailability(
  state: AppState,
  doctorId: string,
  date: string,
): Promise<{ status: DoctorStatus; waitMinutes: number; slots: DoctorSlot[] }> {
  await simulateNetwork(state);
  const doc = state.doctors.find(d => d.id === doctorId);
  if (!doc) throw new Error("Doctor record not found.");
  return {
    status: doc.status,
    waitMinutes: doc.waitMinutes,
    slots: doc.slotsByDate[date] ?? [],
  };
}

export async function bookAppointment(
  state: AppState,
  input: { doctorId: string; patientId: string; date: string; time: string; reason: string },
): Promise<{ booking: AppointmentBooking; notification: AppNotification; nextState: AppState }> {
  await simulateNetwork(state);
  const doc = state.doctors.find(d => d.id === input.doctorId);
  const patient = state.profiles.find(p => p.id === input.patientId);
  if (!doc || !patient) throw new Error("Select a valid doctor and patient profile.");

  const slots = doc.slotsByDate[input.date] ?? [];
  const targetSlot = slots.find(s => s.time === input.time);
  if (!targetSlot || targetSlot.status === "booked") {
    throw new Error("That slot was just booked. Please select another open time.");
  }

  const booking: AppointmentBooking = {
    id: `appt-${Date.now()}`,
    reference: `BC-${Math.floor(1000 + Math.random() * 9000)}`,
    doctorId: doc.id,
    doctorName: doc.name,
    department: doc.department,
    patientId: patient.id,
    patientName: patient.name,
    date: input.date,
    time: input.time,
    reason: input.reason.trim() || "General consultation",
    createdAt: new Date().toISOString(),
  };

  const nextDoctors = state.doctors.map(d => {
    if (d.id !== doc.id) return d;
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

  const notification: AppNotification = {
    id: `notif-${Date.now()}`,
    patientId: patient.id,
    category: "appointments",
    kind: "appointment",
    title: `Appointment booked — ${doc.name}`,
    message: `Ref ${booking.reference}: ${input.date} at ${input.time} (${doc.room}).`,
    regionalPreview: {
      en: `Your appointment with ${doc.name} on ${input.date} at ${input.time} is confirmed.`,
      hi: `${doc.name} के साथ ${input.date} को ${input.time} बजे आपका अपॉइंटमेंट कन्फर्म हो गया है।`,
      mr: `${doc.name} यांच्यासोबत ${input.date} रोजी ${input.time} वाजता भेट निश्चित झाली आहे.`,
      gu: `${doc.name} સાથે ${input.date} ના રોજ ${input.time} વાગ્યે એપોઇન્ટમેન્ટ કન્ફર્મ થઈ છે.`,
      bho: `${doc.name} से ${input.date} के ${input.time} बजे वाला भेंट पक्का हो गइल बा।`,
      pa: `${doc.name} ਨਾਲ ${input.date} ਨੂੰ ${input.time} ਵਜੇ ਤੁਹਾਡੀ ਅਪਾਇੰਟਮੈਂਟ ਪੱਕੀ ਹੋ ਗਈ ਹੈ।`,
    },
    timestamp: "Just now",
    read: false,
    actionLabel: "View OPD Token",
    actionHref: "/services/doctor-availability",
  };

  const tokenNumber = `OPD-${Math.floor(15 + Math.random() * 25)}`;
  const nextState: AppState = {
    ...state,
    doctors: nextDoctors,
    appointments: [booking, ...state.appointments],
    opdToken: {
      tokenNumber,
      doctorId: doc.id,
      doctorName: doc.name,
      department: doc.department,
      room: doc.room,
      date: input.date,
      time: input.time,
      queuePosition: Math.max(1, Math.round(doc.waitMinutes / 5) + 1),
      estimatedWaitMinutes: doc.waitMinutes + 5,
    },
    notifications: [notification, ...state.notifications],
  };

  return { booking, notification, nextState };
}

export async function getPrescriptions(state: AppState, patientId: string): Promise<Prescription[]> {
  await simulateNetwork(state);
  return state.prescriptions.filter(rx => rx.patientId === patientId);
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
  await simulateNetwork(state);
  const doc = state.doctors.find(d => d.id === input.doctorId) ?? state.doctors[0];
  const today = clinicToday();
  const rxId = `rx-${Date.now()}`;

  const prescription: Prescription = {
    id: rxId,
    patientId: input.patientId,
    doctorId: doc.id,
    doctorName: doc.name,
    department: doc.department,
    date: today,
    status: "approved",
    medicines: input.medicines,
    clinicianNotes: input.clinicianNotes,
    source: input.source,
  };

  const newDoses: MedicineDose[] = input.medicines.map((item, idx) => ({
    id: `dose-${Date.now()}-${idx}`,
    patientId: input.patientId,
    prescriptionId: rxId,
    medicineName: item.medicineName,
    strength: item.strength,
    dosage: item.dosage,
    timingSlot: item.timingSlot,
    scheduledTime: item.scheduledTime,
    durationDays: item.durationDays,
    dayNumber: 1,
    status: "pending",
    alarmEnabled: true,
    appearance: {
      shape: idx % 2 === 0 ? "oval" : "round",
      color: "#e6f2f1",
      accentColor: "#28595a",
      description: "Illustrative tablet icon — confirm bottle/strip label",
      illustrative: true,
    },
    instructions: item.instructions || "Take as directed by clinician.",
    regionalInstruction: {
      en: `Take ${item.dosage} of ${item.medicineName} ${item.strength}. ${item.instructions}`,
      hi: `${item.medicineName} ${item.strength} की ${item.dosage} लें। ${item.instructions}`,
      mr: `${item.medicineName} ${item.strength} ची ${item.dosage} घ्या. ${item.instructions}`,
      gu: `${item.medicineName} ${item.strength} ની ${item.dosage} લો. ${item.instructions}`,
      bho: `${item.medicineName} ${item.strength} के ${item.dosage} खाईं।`,
      pa: `${item.medicineName} ${item.strength} ਦੀ ${item.dosage} ਲਓ।`,
    },
    prescribedBy: doc.name,
  }));

  const historyItem: HistoryRecord = {
    id: `hist-${Date.now()}`,
    patientId: input.patientId,
    kind: "prescription",
    date: today,
    title: `Prescription Approved (${input.medicines.length} item${input.medicines.length === 1 ? "" : "s"})`,
    doctorName: doc.name,
    department: doc.department,
    summary: input.medicines.map(m => `${m.medicineName} ${m.strength} (${m.frequency})`).join(", "),
    details: input.clinicianNotes || "Clinician-approved prescription added to patient alarm schedule.",
    source: "doctor-confirmed",
    approvedForPatient: true,
    prescriptionId: rxId,
  };

  const notification: AppNotification = {
    id: `notif-${Date.now()}`,
    patientId: input.patientId,
    category: "medicines",
    kind: "prescription",
    title: `New prescription approved by ${doc.name}`,
    message: `${input.medicines.map(m => `${m.medicineName} ${m.strength}`).join(", ")} added to Medicine Alarms.`,
    regionalPreview: {
      en: `${doc.name} approved your prescription and updated your medicine schedule.`,
      hi: `${doc.name} ने आपका नया पर्चा मंजूर किया है और दवा अलार्म अपडेट हो गया है।`,
      mr: `${doc.name} यांनी तुमचे नवीन प्रिस्क्रिप्शन मंजूर केले आहे.`,
      gu: `${doc.name} એ તમારું નવું પ્રિસ્ક્રિપ્શન મંજૂર કર્યું છે.`,
      bho: `${doc.name} राउर नया पर्चा मंजूर कइले बानी।`,
      pa: `${doc.name} ਨੇ ਤੁਹਾਡਾ ਨਵਾਂ ਨੁਸਖ਼ਾ ਮਨਜ਼ੂਰ ਕੀਤਾ ਹੈ।`,
    },
    timestamp: "Just now",
    read: false,
    actionLabel: "Open Medicine Alarms",
    actionHref: "/services/medicine-alarm",
  };

  const nextState: AppState = {
    ...state,
    prescriptions: [prescription, ...state.prescriptions],
    doses: [...state.doses, ...newDoses],
    history: [historyItem, ...state.history],
    notifications: [notification, ...state.notifications],
  };

  return { prescription, nextState };
}

export async function getMedicineSchedule(state: AppState, patientId: string): Promise<MedicineDose[]> {
  await simulateNetwork(state);
  return state.doses
    .filter(dose => dose.patientId === patientId)
    .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
}

export async function updateMedicineStatus(
  state: AppState,
  doseId: string,
  status: DoseStatus,
  viaVoice = false,
): Promise<AppState> {
  await simulateNetwork(state);
  const target = state.doses.find(d => d.id === doseId);
  if (!target) throw new Error("Dose not found.");

  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");

  return {
    ...state,
    doses: state.doses.map(d => (d.id === doseId ? { ...d, status } : d)),
    alarmHistory: [
      {
        id: `ah-${Date.now()}`,
        doseId: target.id,
        medicineName: `${target.medicineName} ${target.strength}`,
        scheduledTime: target.scheduledTime,
        action: status,
        actedAt: `${clinicToday()} ${hh}:${mm}`,
        viaVoice,
      },
      ...state.alarmHistory,
    ],
  };
}

export async function getNotifications(state: AppState, patientId: string): Promise<AppNotification[]> {
  await simulateNetwork(state);
  return state.notifications.filter(n => n.patientId === patientId);
}

export async function markNotificationAsRead(state: AppState, notificationId: string): Promise<AppState> {
  await simulateNetwork(state);
  return {
    ...state,
    notifications: state.notifications.map(n => (n.id === notificationId ? { ...n, read: true } : n)),
  };
}

export async function transcribeAudio(
  state: AppState,
  mockTranscript: string,
  language: LanguageCode,
): Promise<{ transcript: string; simulated: true; languageName: string; command: ReturnType<typeof parseVoiceCommand> }> {
  await simulateNetwork(state);
  const lang = getLanguageOption(language);
  return {
    transcript: mockTranscript,
    simulated: true,
    languageName: lang.name,
    command: parseVoiceCommand(mockTranscript),
  };
}

export async function translateMessage(
  state: AppState,
  text: string,
  fromLang: LanguageCode,
  toLang: LanguageCode,
): Promise<{ translatedText: string; uncertain: boolean; simulated: true }> {
  await simulateNetwork(state);
  const trimmed = text.trim();
  const lowered = trimmed.toLowerCase();
  const uncertain = lowered.includes("thoda") || lowered.includes("हल्का") || lowered.includes("approx") || trimmed.length < 8;

  const dictionary: Array<{ matches: string[]; en: string; hi: string; mr: string; gu: string; bho: string; pa: string }> = [
    {
      matches: ["sugar", "शुगर", "साखर", "શુગર", "ਸ਼ੂਗਰ"],
      en: "Take medication after breakfast and check fasting blood sugar once a week.",
      hi: "नाश्ते के बाद दवा लें और सप्ताह में एक बार खाली पेट शुगर की जाँच करें।",
      mr: "नाश्त्यानंतर औषध घ्या आणि आठवड्यातून एकदा उपाशीपोटी साखर तपासा.",
      gu: "નાસ્તા પછી દવા લો અને અઠવાડિયામાં એકવાર ભૂખ્યા પેટે શુગર તપાસો.",
      bho: "नाश्ता के बाद दवाई खाईं आ हफ्ते में एक बेर खाली पेट शुगर जाँच कराईं।",
      pa: "ਨਾਸ਼ਤੇ ਤੋਂ ਬਾਅਦ ਦਵਾਈ ਲਓ ਅਤੇ ਹਫ਼ਤੇ ਵਿੱਚ ਇੱਕ ਵਾਰ ਖਾਲੀ ਪੇਟ ਸ਼ੂਗਰ ਚੈੱਕ ਕਰਵਾਓ।",
    },
    {
      matches: ["dizzy", "चक्कर", "ચક્કર", "ਚੱਕਰ"],
      en: "I feel dizzy when standing up in the morning.",
      hi: "सुबह खड़े होने पर मुझे हल्का चक्कर महसूस होता है।",
      mr: "सकाळी उठल्यावर मला थोडा चक्कर आल्यासारखे वाटते.",
      gu: "સવારે ઊભા થતી વખતે મને હળવા ચક્કર આવે છે.",
      bho: "भोर में उठला पर हमरा हल्का चक्कर आवता।",
      pa: "ਸਵੇਰੇ ਉੱਠਣ ਵੇਲੇ ਮੈਨੂੰ ਹਲਕਾ ਚੱਕਰ ਮਹਿਸੂਸ ਹੁੰਦਾ ਹੈ।",
    },
    {
      matches: ["पानी", "water", "पाणी", "પાਣੀ", "ਪਾਣੀ"],
      en: "Please drink plenty of water and avoid skipping lunch before your tablet.",
      hi: "कृपया पर्याप्त पानी पिएं और गोली से पहले दोपहर का खाना न छोड़ें।",
      mr: "कृपया पुरेसे पाणी प्या आणि गोळीपूर्वी दुपारचे जेवण टाळू नका.",
      gu: "કૃપા કરીને પૂરતું પાણી પીઓ અને ગોળી પહેલાં બપોરનું ભોજન ન ટાળો.",
      bho: "कृपया खूब पानी पीहीं आ गोली खाए से पहिले खाना मत छोड़ीं।",
      pa: "ਕਿਰਪਾ ਕਰਕੇ ਕਾਫ਼ੀ ਪਾਣੀ ਪੀਓ ਅਤੇ ਗੋਲੀ ਤੋਂ ਪਹਿਲਾਂ ਦੁਪਹਿਰ ਦਾ ਖਾਣਾ ਨਾ ਛੱਡੋ।",
    },
  ];

  const found = dictionary.find(entry => entry.matches.some(m => lowered.includes(m)));
  if (found) {
    return { translatedText: found[toLang], uncertain, simulated: true };
  }

  const targetMeta = getLanguageOption(toLang);
  const fromMeta = getLanguageOption(fromLang);
  if (fromLang === toLang) {
    return { translatedText: trimmed, uncertain: false, simulated: true };
  }
  return {
    translatedText: `[${targetMeta.name} translation from ${fromMeta.name} — Demo] ${trimmed}`,
    uncertain,
    simulated: true,
  };
}

export async function digitizePrescription(
  state: AppState,
  hintText = "",
): Promise<{ candidates: ExtractedMedicineCandidate[]; simulated: true }> {
  await simulateNetwork({ ...state, mockConfig: { ...state.mockConfig, latencyMs: Math.max(450, state.mockConfig.latencyMs) } });
  const lowered = hintText.toLowerCase();

  const candidates: ExtractedMedicineCandidate[] = [
    {
      id: `ocr-${Date.now()}-1`,
      rawText: "Tab Metformn 500mg BD x 30d",
      medicineName: "Metformin SR",
      strength: "500 mg",
      dosage: "1 tablet",
      frequency: "Twice daily",
      timingSlot: "morning",
      scheduledTime: "08:00",
      durationDays: 30,
      instructions: "After breakfast & dinner",
      uncertainWords: ["Metformn", "BD"],
      suggestions: ["Metformin SR", "Metformin HCl", "Glimepiride"],
    },
    {
      id: `ocr-${Date.now()}-2`,
      rawText: lowered.includes("para") ? "Tab Paracetmol 650mg SOS" : "Tab Pantoprazol 40mg OD AC",
      medicineName: lowered.includes("para") ? "Paracetamol" : "Pantoprazole",
      strength: lowered.includes("para") ? "650 mg" : "40 mg",
      dosage: "1 tablet",
      frequency: lowered.includes("para") ? "As needed (max 3/day)" : "Once before breakfast",
      timingSlot: "morning",
      scheduledTime: "07:30",
      durationDays: lowered.includes("para") ? 5 : 14,
      instructions: lowered.includes("para") ? "Take only if fever or body ache" : "30 minutes before breakfast",
      uncertainWords: lowered.includes("para") ? ["Paracetmol", "SOS"] : ["Pantoprazol", "AC"],
      suggestions: lowered.includes("para")
        ? ["Paracetamol 650 mg", "Paracetamol 500 mg"]
        : ["Pantoprazole 40 mg", "Omeprazole 20 mg", "Rabeprazole 20 mg"],
    },
  ];

  return { candidates, simulated: true };
}
