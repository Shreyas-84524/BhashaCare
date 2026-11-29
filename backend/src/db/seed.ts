import { getDb, withTransaction } from "./connection.js";
import { initializeSchema } from "./schema.js";
import { addDays, clinicToday, hashPassword } from "../utils/crypto.js";
import type {
  AlarmPreferences,
  DoctorProfile,
  NotificationPreferences,
} from "../types/domain.js";

export const DEMO_ACCOUNTS = [
  {
    id: "user-demo-patient",
    name: "Asha Sharma",
    email: "asha@bhashacare.demo",
    password: "PatientDemo@123",
    role: "patient" as const,
    patientProfileId: "pat-asha",
    doctorId: null,
  },
  {
    id: "user-demo-doctor",
    name: "Dr. Rajesh Kulkarni",
    email: "doctor@bhashacare.demo",
    password: "DoctorDemo@123",
    role: "doctor" as const,
    patientProfileId: null,
    doctorId: "doc-kulkarni",
  },
  {
    id: "user-demo-caregiver",
    name: "Rohan Sharma",
    email: "rohan@bhashacare.demo",
    password: "CaregiverDemo@123",
    role: "patient" as const,
    patientProfileId: "pat-rohan",
    doctorId: null,
  },
  {
    id: "user-demo-cardio",
    name: "Dr. Priya Deshmukh",
    email: "priya.deshmukh@bhashacare.demo",
    password: "DoctorDemo@123",
    role: "doctor" as const,
    patientProfileId: null,
    doctorId: "doc-deshmukh",
  },
];

const SLOT_TIMES = ["09:30", "10:15", "11:00", "12:00", "15:00", "16:30", "17:45"];

export function seedDatabase(options: { reset?: boolean } = {}): { seeded: boolean } {
  initializeSchema();
  const db = getDb();

  if (options.reset) {
    withTransaction(() => {
      db.exec(`
        DELETE FROM pad_drafts;
        DELETE FROM consultation_messages;
        DELETE FROM consultations;
        DELETE FROM history_records;
        DELETE FROM alarm_history;
        DELETE FROM medicine_doses;
        DELETE FROM prescriptions;
        DELETE FROM notifications;
        DELETE FROM opd_tokens;
        DELETE FROM bookings;
        DELETE FROM public_appointments;
        DELETE FROM doctor_slots;
        DELETE FROM doctors;
        DELETE FROM user_preferences;
        DELETE FROM patient_profiles;
        DELETE FROM users;
      `);
    });
  }

  const existingCount = (db.prepare("SELECT COUNT(*) as cnt FROM users").get() as { cnt: number }).cnt;
  if (existingCount > 0 && !options.reset) {
    return { seeded: false };
  }

  const today = clinicToday();
  const tomorrow = addDays(today, 1);
  const dayAfter = addDays(today, 2);
  const nowIso = new Date().toISOString();

  withTransaction(() => {
    const insertUser = db.prepare(`
      INSERT OR IGNORE INTO users (id, name, email, password_hash, role, patient_profile_id, doctor_id, is_demo, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
    `);

    for (const acc of DEMO_ACCOUNTS) {
      insertUser.run(
        acc.id,
        acc.name,
        acc.email,
        hashPassword(acc.password),
        acc.role,
        acc.patientProfileId,
        acc.doctorId,
        nowIso,
      );
    }

    const insertProfile = db.prepare(`
      INSERT OR IGNORE INTO patient_profiles (
        id, owner_user_id, name, relation, age, gender, blood_group,
        preferred_language, conditions_json, allergies_json, genetic_markers_json, emergency_contact, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const profiles = [
      {
        id: "pat-asha",
        ownerUserId: "user-demo-patient",
        name: "Asha Sharma",
        relation: "Self (Mother)",
        age: 64,
        gender: "Female",
        bloodGroup: "B+",
        preferredLanguage: "hi",
        conditions: ["Type 2 Diabetes (controlled)", "Essential Hypertension"],
        allergies: ["Sulfa drugs (rash)", "Penicillin sensitivity"],
        geneticMarkers: ["HLA-B*15:02"],
        emergencyContact: "Rohan Sharma (+91 98200 00112)",
      },
      {
        id: "pat-rohan",
        ownerUserId: "user-demo-patient",
        name: "Rohan Sharma",
        relation: "Son / Caregiver",
        age: 38,
        gender: "Male",
        bloodGroup: "O+",
        preferredLanguage: "en",
        conditions: ["Seasonal Mild Asthma"],
        allergies: ["No documented drug allergies"],
        geneticMarkers: ["CYP2C19 (*2/*2 Poor Metabolizer)"],
        emergencyContact: "Asha Sharma (+91 98200 00110)",
      },
      {
        id: "pat-meera",
        ownerUserId: "user-demo-patient",
        name: "Meera Sharma",
        relation: "Granddaughter",
        age: 9,
        gender: "Female",
        bloodGroup: "B+",
        preferredLanguage: "en",
        conditions: ["Routine pediatric wellness"],
        allergies: ["No documented drug allergies"],
        geneticMarkers: [],
        emergencyContact: "Rohan Sharma (+91 98200 00112)",
      },
    ];

    for (const p of profiles) {
      insertProfile.run(
        p.id,
        p.ownerUserId,
        p.name,
        p.relation,
        p.age,
        p.gender,
        p.bloodGroup,
        p.preferredLanguage,
        JSON.stringify(p.conditions),
        JSON.stringify(p.allergies),
        JSON.stringify(p.geneticMarkers),
        p.emergencyContact,
        nowIso,
      );
    }

    const defaultAlarmPrefs: AlarmPreferences = {
      sound: "soft-chime",
      language: "hi",
      snoozeMinutes: 10,
    };
    const defaultNotifPrefs: NotificationPreferences = {
      inApp: true,
      browser: false,
      whatsapp: false,
      spokenAlerts: true,
    };

    const insertPrefs = db.prepare(`
      INSERT OR IGNORE INTO user_preferences (
        user_id, language, alarm_prefs_json, notification_prefs_json,
        active_patient_id, active_doctor_id, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    for (const acc of DEMO_ACCOUNTS) {
      insertPrefs.run(
        acc.id,
        acc.role === "doctor" ? "en" : "hi",
        JSON.stringify(defaultAlarmPrefs),
        JSON.stringify(defaultNotifPrefs),
        acc.patientProfileId ?? "pat-asha",
        acc.doctorId ?? "doc-kulkarni",
        nowIso,
      );
    }

    const doctors: Array<Omit<DoctorProfile, "slotsByDate"> & { bookedByDate: Record<string, string[]> }> = [
      {
        id: "doc-kulkarni",
        name: "Dr. Rajesh Kulkarni",
        department: "General Medicine",
        specialization: "Senior Physician & Diabetes Care",
        experienceYears: 14,
        languages: ["en", "hi", "mr"],
        status: "available",
        waitMinutes: 10,
        nextAvailable: "10:15",
        room: "OPD 104",
        bookedByDate: { [today]: ["09:30"], [tomorrow]: [], [dayAfter]: [] },
      },
      {
        id: "doc-deshmukh",
        name: "Dr. Priya Deshmukh",
        department: "Cardiology",
        specialization: "Preventive & Clinical Cardiology",
        experienceYears: 11,
        languages: ["en", "hi", "mr", "gu"],
        status: "in-consultation",
        waitMinutes: 25,
        nextAvailable: "11:00",
        room: "Heart Wing 202",
        bookedByDate: { [today]: ["09:30", "10:15"], [tomorrow]: ["09:30"], [dayAfter]: [] },
      },
      {
        id: "doc-patel",
        name: "Dr. Vikram Patel",
        department: "Orthopedics",
        specialization: "Joint Mobility & Spine Care",
        experienceYears: 12,
        languages: ["en", "hi", "gu"],
        status: "available",
        waitMinutes: 12,
        nextAvailable: "10:15",
        room: "Ortho 109",
        bookedByDate: { [today]: ["09:30"], [tomorrow]: [], [dayAfter]: [] },
      },
      {
        id: "doc-nair",
        name: "Dr. Ananya Nair",
        department: "Pediatrics",
        specialization: "Child Wellness & Immunization",
        experienceYears: 9,
        languages: ["en", "hi", "mr"],
        status: "available",
        waitMinutes: 8,
        nextAvailable: "10:15",
        room: "Peds 106",
        bookedByDate: { [today]: ["09:30"], [tomorrow]: [], [dayAfter]: [] },
      },
      {
        id: "doc-joshi",
        name: "Dr. Sunita Joshi",
        department: "Gynecology",
        specialization: "Maternal & Preventive Women’s Health",
        experienceYears: 16,
        languages: ["en", "hi", "mr"],
        status: "on-break",
        waitMinutes: 30,
        nextAvailable: "12:00",
        room: "Care Suite 205",
        bookedByDate: { [today]: ["09:30", "10:15", "11:00"], [tomorrow]: [], [dayAfter]: [] },
      },
      {
        id: "doc-singh",
        name: "Dr. Harpreet Singh",
        department: "Dialysis",
        specialization: "Nephrology & Dialysis Care",
        experienceYears: 13,
        languages: ["en", "hi", "pa"],
        status: "in-consultation",
        waitMinutes: 20,
        nextAvailable: "11:00",
        room: "Renal Unit 301",
        bookedByDate: { [today]: ["09:30", "10:15"], [tomorrow]: [], [dayAfter]: [] },
      },
      {
        id: "doc-rao",
        name: "Dr. Kavita Rao",
        department: "Chemotherapy",
        specialization: "Daycare Oncology Coordination",
        experienceYears: 15,
        languages: ["en", "hi", "bho"],
        status: "emergency",
        waitMinutes: 45,
        nextAvailable: "15:00",
        room: "Oncology Bay 304",
        bookedByDate: { [today]: ["09:30", "10:15", "11:00", "12:00"], [tomorrow]: ["09:30"], [dayAfter]: [] },
      },
      {
        id: "doc-verma",
        name: "Dr. Arjun Verma",
        department: "Physiotherapy",
        specialization: "Post-Stroke & Mobility Rehab",
        experienceYears: 8,
        languages: ["en", "hi", "bho", "pa"],
        status: "available",
        waitMinutes: 5,
        nextAvailable: "10:15",
        room: "Rehab Hall 102",
        bookedByDate: { [today]: [], [tomorrow]: [], [dayAfter]: [] },
      },
      {
        id: "doc-gupta",
        name: "Dr. Neha Gupta",
        department: "Radiology",
        specialization: "Ultrasound & Diagnostic Imaging",
        experienceYears: 10,
        languages: ["en", "hi", "gu"],
        status: "off-duty",
        waitMinutes: 0,
        nextAvailable: `${tomorrow} 09:30`,
        room: "Imaging 008",
        bookedByDate: { [tomorrow]: [], [dayAfter]: [] },
      },
    ];

    const insertDoctor = db.prepare(`
      INSERT OR IGNORE INTO doctors (
        id, name, department, specialization, experience_years,
        languages_json, status, wait_minutes, next_available, room
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertSlot = db.prepare(`
      INSERT OR IGNORE INTO doctor_slots (id, doctor_id, date, time, status)
      VALUES (?, ?, ?, ?, ?)
    `);

    for (const doc of doctors) {
      insertDoctor.run(
        doc.id,
        doc.name,
        doc.department,
        doc.specialization,
        doc.experienceYears,
        JSON.stringify(doc.languages),
        doc.status,
        doc.waitMinutes,
        doc.nextAvailable,
        doc.room,
      );
      for (const [date, bookedTimes] of Object.entries(doc.bookedByDate)) {
        for (const time of SLOT_TIMES) {
          insertSlot.run(
            `${doc.id}-${date}-${time}`,
            doc.id,
            date,
            time,
            bookedTimes.includes(time) ? "booked" : "open",
          );
        }
      }
    }

    const insertPrescription = db.prepare(`
      INSERT OR IGNORE INTO prescriptions (
        id, patient_id, doctor_id, doctor_name, department, date,
        status, medicines_json, clinician_notes, source, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertPrescription.run(
      "rx-101",
      "pat-asha",
      "doc-kulkarni",
      "Dr. Rajesh Kulkarni",
      "General Medicine",
      addDays(today, -12),
      "approved",
      JSON.stringify([
        {
          id: "rxi-1",
          medicineName: "Metformin SR",
          strength: "500 mg",
          dosage: "1 tablet",
          frequency: "Once daily",
          timingSlot: "morning",
          scheduledTime: "08:00",
          durationDays: 30,
          instructions: "After breakfast with water",
        },
        {
          id: "rxi-2",
          medicineName: "Amlodipine",
          strength: "5 mg",
          dosage: "1 tablet",
          frequency: "Once daily",
          timingSlot: "afternoon",
          scheduledTime: "13:30",
          durationDays: 30,
          instructions: "After lunch",
        },
        {
          id: "rxi-3",
          medicineName: "Atorvastatin",
          strength: "10 mg",
          dosage: "1 tablet",
          frequency: "Once daily",
          timingSlot: "evening",
          scheduledTime: "19:00",
          durationDays: 30,
          instructions: "Evening with water",
        },
        {
          id: "rxi-4",
          medicineName: "Vitamin B12 Supplement",
          strength: "1500 mcg",
          dosage: "1 capsule",
          frequency: "Once daily",
          timingSlot: "night",
          scheduledTime: "21:30",
          durationDays: 21,
          instructions: "After dinner",
        },
      ]),
      "Continue morning walk 20 mins. Check fasting blood sugar before next visit.",
      "doctor-workspace",
      nowIso,
    );

    insertPrescription.run(
      "rx-102",
      "pat-rohan",
      "doc-kulkarni",
      "Dr. Rajesh Kulkarni",
      "General Medicine",
      addDays(today, -5),
      "approved",
      JSON.stringify([
        {
          id: "rxi-5",
          medicineName: "Montelukast",
          strength: "10 mg",
          dosage: "1 tablet",
          frequency: "Once nightly",
          timingSlot: "night",
          scheduledTime: "22:00",
          durationDays: 14,
          instructions: "At bedtime",
        },
      ]),
      "Avoid dust triggers; carry spacer when travelling.",
      "doctor-workspace",
      nowIso,
    );

    const insertDose = db.prepare(`
      INSERT OR IGNORE INTO medicine_doses (
        id, patient_id, prescription_id, medicine_name, strength, dosage,
        timing_slot, scheduled_time, duration_days, day_number, status,
        alarm_enabled, appearance_json, instructions, regional_instruction_json, prescribed_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const doses = [
      {
        id: "dose-1",
        patientId: "pat-asha",
        prescriptionId: "rx-101",
        medicineName: "Metformin SR",
        strength: "500 mg",
        dosage: "1 tablet",
        timingSlot: "morning",
        scheduledTime: "08:00",
        durationDays: 30,
        dayNumber: 12,
        status: "taken",
        alarmEnabled: 1,
        appearance: {
          shape: "oval",
          color: "#f4f6f8",
          accentColor: "#9cbac6",
          description: "White oval tablet",
          illustrative: true,
        },
        instructions: "Take after breakfast with a full glass of water.",
        regionalInstruction: {
          en: "Take 1 Metformin 500 mg tablet after breakfast with water.",
          hi: "नाश्ते के बाद पानी के साथ 1 मेटफॉर्मिन 500 मिलीग्राम गोली लें।",
          mr: "नाश्त्यानंतर पाण्यासोबत 1 मेटफॉर्मिन 500 मिलीग्रॅम गोळी घ्या.",
          gu: "નાસ્તા પછી પાણી સાથે 1 મેટફોર્મિન 500 મિગ્રા ગોળી લો.",
          bho: "नाश्ता के बाद पानी के संगे 1 मेटफॉर्मिन 500 एमजी गोली खाईं।",
          pa: "ਨਾਸ਼ਤੇ ਤੋਂ ਬਾਅਦ ਪਾਣੀ ਨਾਲ 1 ਮੈਟਫੋਰਮਿਨ 500 ਮਿਲੀਗ੍ਰਾਮ ਗੋਲੀ ਲਓ।",
        },
        prescribedBy: "Dr. Rajesh Kulkarni",
      },
      {
        id: "dose-2",
        patientId: "pat-asha",
        prescriptionId: "rx-101",
        medicineName: "Amlodipine",
        strength: "5 mg",
        dosage: "1 tablet",
        timingSlot: "afternoon",
        scheduledTime: "13:30",
        durationDays: 30,
        dayNumber: 12,
        status: "pending",
        alarmEnabled: 1,
        appearance: {
          shape: "round",
          color: "#dceef6",
          accentColor: "#6e9db2",
          description: "Small pale-blue round tablet",
          illustrative: true,
        },
        instructions: "Take after lunch at the same time daily.",
        regionalInstruction: {
          en: "Take 1 Amlodipine 5 mg tablet after lunch.",
          hi: "दोपहर के भोजन के बाद 1 एम्लोडिपिन 5 मिलीग्राम गोली लें।",
          mr: "दुपारच्या जेवणानंतर 1 अमलोडिपिन 5 मिलीग्रॅम गोळी घ्या.",
          gu: "બપોરના ભોજન પછી 1 એમ્લોડિપિન 5 મિગ્રા ગોળી લો.",
          bho: "दुपहर के खाना के बाद 1 एम्लोडिपिन 5 एमजी गोली खाईं।",
          pa: "ਦੁਪਹਿਰ ਦੇ ਖਾਣੇ ਤੋਂ ਬਾਅਦ 1 ਐਮਲੋਡੀਪਿਨ 5 ਮਿਲੀਗ੍ਰਾਮ ਗੋਲੀ ਲਓ।",
        },
        prescribedBy: "Dr. Priya Deshmukh",
      },
      {
        id: "dose-3",
        patientId: "pat-asha",
        prescriptionId: "rx-101",
        medicineName: "Atorvastatin",
        strength: "10 mg",
        dosage: "1 tablet",
        timingSlot: "evening",
        scheduledTime: "19:00",
        durationDays: 30,
        dayNumber: 12,
        status: "pending",
        alarmEnabled: 1,
        appearance: {
          shape: "oval",
          color: "#f7e8d8",
          accentColor: "#d1a77c",
          description: "Peach oval tablet",
          illustrative: true,
        },
        instructions: "Take in the evening with water.",
        regionalInstruction: {
          en: "Take 1 Atorvastatin 10 mg tablet in the evening.",
          hi: "शाम को पानी के साथ 1 एटोरवास्टेटिन 10 मिलीग्राम गोली लें।",
          mr: "संध्याकाळी पाण्यासोबत 1 अ‍ॅटोर्वास्टॅटिन 10 मिलीग्रॅम गोळी घ्या.",
          gu: "સાંજે પાણી સાથે 1 એટોર્વાસ્ટેટિન 10 મિગ્રા ગોળી લો.",
          bho: "साँझ के पानी के संगे 1 एटोरवास्टेटिन 10 एमजी गोली खाईं।",
          pa: "ਸ਼ਾਮ ਨੂੰ ਪਾਣੀ ਨਾਲ 1 ਐਟੋਰਵਾਸਟੈਟਿਨ 10 ਮਿਲੀਗ੍ਰਾਮ ਗੋਲੀ ਲਓ।",
        },
        prescribedBy: "Dr. Priya Deshmukh",
      },
      {
        id: "dose-4",
        patientId: "pat-asha",
        prescriptionId: "rx-101",
        medicineName: "Vitamin B12 Supplement",
        strength: "1500 mcg",
        dosage: "1 capsule",
        timingSlot: "night",
        scheduledTime: "21:30",
        durationDays: 21,
        dayNumber: 12,
        status: "pending",
        alarmEnabled: 1,
        appearance: {
          shape: "capsule",
          color: "#b83f49",
          accentColor: "#f3e3d3",
          description: "Red & cream capsule",
          illustrative: true,
        },
        instructions: "Take after dinner before sleep.",
        regionalInstruction: {
          en: "Take 1 Vitamin B12 capsule after dinner.",
          hi: "रात के खाने के बाद 1 विटामिन बी12 कैप्सूल लें।",
          mr: "रात्रीच्या जेवणानंतर 1 व्हिटॅमिन बी12 कॅप्सूल घ्या.",
          gu: "રાત્રિભોજન પછી 1 વિટામિન બી12 કેપ્સ્યુલ લો.",
          bho: "रात के खाना के बाद 1 विटामिन बी12 कैप्सूल खाईं।",
          pa: "ਰਾਤ ਦੇ ਖਾਣੇ ਤੋਂ ਬਾਅਦ 1 ਵਿਟਾਮਿਨ ਬੀ12 ਕੈਪਸੂਲ ਲਓ।",
        },
        prescribedBy: "Dr. Rajesh Kulkarni",
      },
      {
        id: "dose-5",
        patientId: "pat-rohan",
        prescriptionId: "rx-102",
        medicineName: "Montelukast",
        strength: "10 mg",
        dosage: "1 tablet",
        timingSlot: "night",
        scheduledTime: "22:00",
        durationDays: 14,
        dayNumber: 5,
        status: "pending",
        alarmEnabled: 1,
        appearance: {
          shape: "round",
          color: "#f2dec4",
          accentColor: "#c8a374",
          description: "Beige round tablet",
          illustrative: true,
        },
        instructions: "Take once at bedtime.",
        regionalInstruction: {
          en: "Take 1 Montelukast 10 mg tablet before sleep.",
          hi: "सोने से पहले 1 मोंटेलुकास्ट 10 मिलीग्राम गोली लें।",
          mr: "झोपण्यापूर्वी 1 मॉन्टेलुकास्ट 10 मिलीग्रॅम गोळी घ्या.",
          gu: "સૂતા પહેલા 1 મોન્ટેલુકાસ્ટ 10 મિગ્રા ગોળી લો.",
          bho: "सुते से पहिले 1 मोंटेलुकास्ट 10 एमजी गोली खाईं।",
          pa: "ਸੌਣ ਤੋਂ ਪਹਿਲਾਂ 1 ਮੋਂਟੇਲੁਕਾਸਟ 10 ਮਿਲੀਗ੍ਰਾਮ ਗੋਲੀ ਲਓ।",
        },
        prescribedBy: "Dr. Rajesh Kulkarni",
      },
    ];

    for (const d of doses) {
      insertDose.run(
        d.id,
        d.patientId,
        d.prescriptionId,
        d.medicineName,
        d.strength,
        d.dosage,
        d.timingSlot,
        d.scheduledTime,
        d.durationDays,
        d.dayNumber,
        d.status,
        d.alarmEnabled,
        JSON.stringify(d.appearance),
        d.instructions,
        JSON.stringify(d.regionalInstruction),
        d.prescribedBy,
      );
    }

    db.prepare(`
      INSERT OR IGNORE INTO alarm_history (id, dose_id, patient_id, medicine_name, scheduled_time, action, acted_at, via_voice)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run("ah-1", "dose-1", "pat-asha", "Metformin SR 500 mg", "08:00", "taken", `${today} 08:04`, 1);

    const insertNotif = db.prepare(`
      INSERT OR IGNORE INTO notifications (
        id, patient_id, category, kind, title, message,
        regional_preview_json, timestamp_label, read, action_label, action_href, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const notifications = [
      {
        id: "notif-1",
        patientId: "pat-asha",
        category: "medicines",
        kind: "upcoming",
        title: "Upcoming afternoon medicine",
        message: "Amlodipine 5 mg (1 tablet) is scheduled for 13:30 after lunch.",
        regionalPreview: {
          en: "Reminder: Amlodipine 5 mg is due at 1:30 PM after lunch.",
          hi: "याद दिला दें: दोपहर 1:30 बजे भोजन के बाद एम्लोडिपिन 5 मिलीग्राम लेनी है।",
          mr: "आठवण: दुपारी 1:30 वाजता जेवणानंतर अमलोडिपिन 5 मिलीग्रॅम घ्यायची आहे.",
          gu: "યાદ: બપોરે 1:30 વાગ્યે ભોજન પછી એમ્લોડિપિન 5 મિગ્રા લેવાની છે.",
          bho: "याद राखीं: दुपहर 1:30 बजे खाना के बाद एम्लोडिपिन 5 एमजी लेवे के बा।",
          pa: "ਯਾਦ: ਦੁਪਹਿਰ 1:30 ਵਜੇ ਖਾਣੇ ਤੋਂ ਬਾਅਦ ਐਮਲੋਡੀਪਿਨ 5 ਮਿਲੀਗ੍ਰਾਮ ਲੈਣੀ ਹੈ।",
        },
        timestamp: "10 mins ago",
        read: 0,
        actionLabel: "Open Medicine Alarms",
        actionHref: "/services/medicine-alarm",
      },
      {
        id: "notif-2",
        patientId: "pat-asha",
        category: "medicines",
        kind: "missed",
        title: "Yesterday evening reminder missed",
        message: "Vitamin B12 1500 mcg at 21:30 was not marked complete yesterday.",
        regionalPreview: {
          en: "Yesterday’s 9:30 PM Vitamin B12 reminder was missed. Review your schedule.",
          hi: "कल रात 9:30 बजे की विटामिन बी12 खुराक छूट गई थी।",
          mr: "काल रात्री 9:30 ची व्हिटॅमिन बी12 गोळी राहिली होती.",
          gu: "ગઈકાલે રાત્રે 9:30 ની વિટામિન બી12 ગોળી રહી ગઈ હતી.",
          bho: "कल रात 9:30 बजे वाला विटामिन बी12 छूट गइल रहे।",
          pa: "ਕੱਲ੍ਹ ਰਾਤ 9:30 ਵਜੇ ਦੀ ਵਿਟਾਮਿਨ ਬੀ12 ਖੁਰਾਕ ਰਹਿ ਗਈ ਸੀ।",
        },
        timestamp: "2 hours ago",
        read: 0,
        actionLabel: "Review schedule",
        actionHref: "/services/medicine-alarm",
      },
      {
        id: "notif-3",
        patientId: "pat-asha",
        category: "medicines",
        kind: "prescription",
        title: "Prescription updated by Dr. Rajesh Kulkarni",
        message: "Metformin SR 500 mg and Vitamin B12 added to your active schedule.",
        regionalPreview: {
          en: "Dr. Rajesh Kulkarni updated your active prescription.",
          hi: "डॉ. राजेश कुलकर्णी ने आपका पर्चा अपडेट किया है।",
          mr: "डॉ. राजेश कुलकर्णी यांनी तुमचे प्रिस्क्रिप्शन अद्ययावत केले आहे.",
          gu: "ડૉ. રાજેશ કુલકર્ણીએ તમારું પ્રિસ્ક્રિપ્શન અપડેટ કર્યું છે.",
          bho: "डॉ. राजेश कुलकर्णी राउर पर्चा अपडेट कइले बानी।",
          pa: "ਡਾ. ਰਾਜੇਸ਼ ਕੁਲਕਰਨੀ ਨੇ ਤੁਹਾਡਾ ਨੁਸਖ਼ਾ ਅੱਪਡੇਟ ਕੀਤਾ ਹੈ।",
        },
        timestamp: "Yesterday",
        read: 1,
        actionLabel: "View in History",
        actionHref: "/services/patient-history?filter=prescription",
      },
      {
        id: "notif-4",
        patientId: "pat-asha",
        category: "appointments",
        kind: "appointment",
        title: "Appointment confirmed — OPD 104",
        message: `Your check-in with Dr. Rajesh Kulkarni is scheduled for ${today} at 10:15.`,
        regionalPreview: {
          en: "Your appointment with Dr. Rajesh Kulkarni is confirmed at 10:15 AM in OPD 104.",
          hi: "डॉ. राजेश कुलकर्णी के साथ आपका अपॉइंटमेंट सुबह 10:15 बजे ओपीडी 104 में पक्का है।",
          mr: "डॉ. राजेश कुलकर्णी यांच्यासोबत सकाळी 10:15 वाजता ओपीडी 104 मध्ये भेट निश्चित आहे.",
          gu: "ડૉ. રાજેશ કુલકર્ણી સાથે સવારે 10:15 વાગ્યે ઓપીડી 104 માં એપોઇન્ટમેન્ટ નક્કી છે.",
          bho: "डॉ. राजेश कुलकर्णी से आज 10:15 बजे ओपीडी 104 में भेंट तय बा।",
          pa: "ਡਾ. ਰਾਜੇਸ਼ ਕੁਲਕਰਨੀ ਨਾਲ ਸਵੇਰੇ 10:15 ਵਜੇ ਓਪੀਡੀ 104 ਵਿੱਚ ਮੁਲਾਕਾਤ ਪੱਕੀ ਹੈ।",
        },
        timestamp: "Today, 08:30",
        read: 0,
        actionLabel: "View live token",
        actionHref: "/services/doctor-availability",
      },
      {
        id: "notif-5",
        patientId: "pat-asha",
        category: "follow-up",
        kind: "follow-up",
        title: "Fasting blood sugar check reminder",
        message: "Follow-up HbA1c & fasting blood glucose lab test recommended before next review.",
        regionalPreview: {
          en: "Remember to complete your fasting blood sugar check before your follow-up visit.",
          hi: "अगली जाँच से पहले खाली पेट शुगर टेस्ट करवाना याद रखें।",
          mr: "पुढील भेटीपूर्वी उपाशीपोटी रक्तातील साखर तपासणी करा.",
          gu: "આગળની તપાસ પહેલાં ભૂખ્યા પેટે શુગર ટેસ્ટ કરાવવાનું યાદ રાખો.",
          bho: "अगिला भेंट से पहिले खाली पेट शुगर जांच करा लिहीं।",
          pa: "ਅਗਲੀ ਮੁਲਾਕਾਤ ਤੋਂ ਪਹਿਲਾਂ ਖਾਲੀ ਪੇਟ ਸ਼ੂਗਰ ਟੈਸਟ ਕਰਵਾਉਣਾ ਯਾਦ ਰੱਖੋ।",
        },
        timestamp: "Yesterday",
        read: 1,
        actionLabel: "Open History",
        actionHref: "/services/patient-history",
      },
      {
        id: "notif-6",
        patientId: "pat-asha",
        category: "follow-up",
        kind: "caregiver",
        title: "Caregiver escalation summary sent",
        message: "Rohan Sharma received a gentle summary of yesterday’s missed evening supplement.",
        regionalPreview: {
          en: "Caregiver Rohan Sharma was notified of one missed supplement reminder.",
          hi: "परिवार के सदस्य रोहन शर्मा को कल की छूटी हुई दवा की सूचना भेजी गई।",
          mr: "काळजीवाहक रोहन शर्मा यांना कालच्या राहिलेल्या गोळीची सूचना पाठवली.",
          gu: "સંભાળ રાખનાર રોહન શર્માને ગઈકાલની ચૂકી ગયેલી દવાની જાણ કરાઈ.",
          bho: "रोहन शर्मा जी के कल छूटल दवाई के सूचना भेजल गइल।",
          pa: "ਰੋਹਨ ਸ਼ਰਮਾ ਨੂੰ ਕੱਲ੍ਹ ਦੀ ਰਹਿ ਗਈ ਦਵਾਈ ਦੀ ਸੂਚਨਾ ਭੇਜੀ ਗਈ।",
        },
        timestamp: "1 hour ago",
        read: 0,
        actionLabel: "Notification settings",
        actionHref: "/services/medicine-notifications#prefs",
      },
    ];

    for (const n of notifications) {
      insertNotif.run(
        n.id,
        n.patientId,
        n.category,
        n.kind,
        n.title,
        n.message,
        JSON.stringify(n.regionalPreview),
        n.timestamp,
        n.read,
        n.actionLabel,
        n.actionHref,
        nowIso,
      );
    }

    db.prepare(`
      INSERT OR IGNORE INTO bookings (
        id, reference, doctor_id, doctor_name, department, patient_id, patient_name,
        date, time, reason, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      "appt-1",
      "BC-1042",
      "doc-kulkarni",
      "Dr. Rajesh Kulkarni",
      "General Medicine",
      "pat-asha",
      "Asha Sharma",
      today,
      "09:30",
      "Routine blood sugar & BP review",
      `${today}T08:15:00Z`,
    );

    db.prepare(`
      INSERT OR IGNORE INTO opd_tokens (
        id, token_number, doctor_id, doctor_name, department, room, date, time,
        queue_position, estimated_wait_minutes, patient_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      "token-active-1",
      "OPD-14",
      "doc-kulkarni",
      "Dr. Rajesh Kulkarni",
      "General Medicine",
      "OPD 104",
      today,
      "10:15",
      2,
      10,
      "pat-asha",
      nowIso,
    );

    const insertCons = db.prepare(`
      INSERT OR IGNORE INTO consultations (
        id, patient_id, doctor_id, scheduled_time, queue_status, urgent,
        symptom_summary_confirmed, ai_draft_summary, doctor_notes, timeline_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertCons.run(
      "cons-1",
      "pat-asha",
      "doc-kulkarni",
      "10:15",
      "in-progress",
      0,
      "Mild morning dizziness over the last 3 days; home fasting glucose 128 mg/dL.",
      "AI Translation Summary (Review required): Patient reports 3 days of morning lightheadedness upon standing and asks whether dinner timing affects morning sugar.",
      "BP 134/84 mmHg seated. Hydration guidance reinforced; continue current regimen pending HbA1c.",
      JSON.stringify([
        "09:50 Checked in at OPD 104",
        "10:02 Vitals recorded by clinic nurse (BP 134/84, Pulse 76)",
        "10:15 Consultation opened with Dr. Rajesh Kulkarni",
      ]),
    );
    insertCons.run(
      "cons-2",
      "pat-rohan",
      "doc-kulkarni",
      "11:00",
      "waiting",
      1,
      "Increased evening wheezing over 48 hours after dust exposure.",
      "AI Translation Summary (Review required): Patient notes chest tightness at night requiring rescue inhaler twice this week.",
      "",
      JSON.stringify(["10:20 Checked in as Priority Review", "Waiting for consultation"]),
    );
    insertCons.run(
      "cons-3",
      "pat-meera",
      "doc-nair",
      "09:30",
      "completed",
      0,
      "Annual school wellness & vaccination follow-up.",
      "Routine pediatric growth review; growth percentile normal.",
      "Growth normal. Next routine check in 6 months.",
      JSON.stringify(["09:30 Consultation started", "09:45 Completed and summary shared"]),
    );

    const insertMsg = db.prepare(`
      INSERT OR IGNORE INTO consultation_messages (
        id, consultation_id, speaker, original_text, original_lang,
        translated_text, target_lang, uncertain, timestamp_label, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertMsg.run(
      "msg-1",
      "cons-1",
      "patient",
      "सुबह उठने पर तीन दिन से हल्का चक्कर आता है और मुँह सूखा लगता है।",
      "hi",
      "I have been feeling mild dizziness upon waking up for 3 days and my mouth feels dry.",
      "en",
      0,
      "10:16",
      nowIso,
    );
    insertMsg.run(
      "msg-2",
      "cons-1",
      "doctor",
      "Did you check your blood pressure or skip dinner before sleeping?",
      "en",
      "क्या आपने अपना ब्लड प्रेशर जाँचा या सोने से पहले रात का खाना छोड़ा था?",
      "hi",
      0,
      "10:17",
      nowIso,
    );
    insertMsg.run(
      "msg-3",
      "cons-1",
      "patient",
      "दवा तो समय पर खाई थी, पर परसों रात को सूप ही पिया था।",
      "hi",
      "I took my medicine on time, though the night before last I only had soup (light meal / fasting uncertainty).",
      "en",
      1,
      "10:18",
      nowIso,
    );
    insertMsg.run(
      "msg-4",
      "cons-2",
      "patient",
      "धूल में जाने के बाद रात को साँस लेने में हल्की सीटी जैसी आवाज़ आ रही है।",
      "hi",
      "After dust exposure, I notice mild wheezing at night while breathing.",
      "en",
      0,
      "10:22",
      nowIso,
    );

    const insertHistory = db.prepare(`
      INSERT OR IGNORE INTO history_records (
        id, patient_id, kind, date, title, doctor_name, department,
        summary, details, source, approved_for_patient, prescription_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const historyItems = [
      {
        id: "hist-1",
        patientId: "pat-asha",
        kind: "consultation",
        date: addDays(today, -12),
        title: "Diabetes & Blood Pressure Review",
        doctorName: "Dr. Rajesh Kulkarni",
        department: "General Medicine",
        summary: "Reviewed fasting glucose log (average 126 mg/dL) and blood pressure (132/82 mmHg). Continued Metformin SR & Amlodipine.",
        details:
          "Confirmed patient tolerating Metformin SR without gastric discomfort. Advised steady meal times, 20-minute morning walk, and repeat HbA1c in 4 weeks.",
        source: "doctor-confirmed",
        approved: 1,
        rxId: "rx-101",
      },
      {
        id: "hist-2",
        patientId: "pat-asha",
        kind: "prescription",
        date: addDays(today, -12),
        title: "Active 4-Medicine Care Plan Approved",
        doctorName: "Dr. Rajesh Kulkarni",
        department: "General Medicine",
        summary: "Metformin SR 500 mg, Amlodipine 5 mg, Atorvastatin 10 mg, and Vitamin B12 1500 mcg.",
        details: "All doses aligned with morning, afternoon, evening, and night meals for easier recall.",
        source: "doctor-confirmed",
        approved: 1,
        rxId: "rx-101",
      },
      {
        id: "hist-3",
        patientId: "pat-asha",
        kind: "procedure",
        date: addDays(today, -28),
        title: "12-Lead ECG & Lipid Profile",
        doctorName: "Dr. Priya Deshmukh",
        department: "Cardiology",
        summary: "Normal sinus rhythm; LDL slightly elevated at 118 mg/dL.",
        details: "Cardiology preventive check cleared patient for low-impact walking. Added Atorvastatin 10 mg at bedtime/evening.",
        source: "doctor-confirmed",
        approved: 1,
        rxId: null,
      },
      {
        id: "hist-4",
        patientId: "pat-asha",
        kind: "patient-update",
        date: addDays(today, -1),
        title: "Patient-Reported Morning Dizziness",
        doctorName: null,
        department: null,
        summary: "Felt mild lightheadedness for 5 minutes after getting up quickly; improved after drinking water.",
        details: "Logged via voice update by Asha Sharma. Not yet clinician-verified — queued for Dr. Kulkarni’s next review.",
        source: "patient-reported",
        approved: 1,
        rxId: null,
      },
      {
        id: "hist-5",
        patientId: "pat-rohan",
        kind: "consultation",
        date: addDays(today, -5),
        title: "Seasonal Asthma Review",
        doctorName: "Dr. Rajesh Kulkarni",
        department: "General Medicine",
        summary: "Mild allergic cough after outdoor commute. Started Montelukast 10 mg nightly for 14 days.",
        details: "Peak flow normal; advised mask in dusty areas and follow-up if night cough persists.",
        source: "doctor-confirmed",
        approved: 1,
        rxId: "rx-102",
      },
    ];

    for (const h of historyItems) {
      insertHistory.run(
        h.id,
        h.patientId,
        h.kind,
        h.date,
        h.title,
        h.doctorName,
        h.department,
        h.summary,
        h.details,
        h.source,
        h.approved,
        h.rxId,
        nowIso,
      );
    }
  });

  return { seeded: true };
}
