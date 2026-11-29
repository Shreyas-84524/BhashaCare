import { getDb } from "./connection.js";

export function initializeSchema(): void {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('patient', 'doctor')),
      patient_profile_id TEXT,
      doctor_id TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS patient_profiles (
      id TEXT PRIMARY KEY,
      owner_user_id TEXT,
      name TEXT NOT NULL,
      relation TEXT NOT NULL,
      age INTEGER NOT NULL,
      gender TEXT NOT NULL,
      blood_group TEXT NOT NULL,
      preferred_language TEXT NOT NULL,
      conditions_json TEXT NOT NULL,
      allergies_json TEXT NOT NULL,
      genetic_markers_json TEXT NOT NULL DEFAULT '[]',
      emergency_contact TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS doctors (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      department TEXT NOT NULL,
      specialization TEXT NOT NULL,
      experience_years INTEGER NOT NULL,
      languages_json TEXT NOT NULL,
      status TEXT NOT NULL,
      wait_minutes INTEGER NOT NULL,
      next_available TEXT NOT NULL,
      room TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS doctor_slots (
      id TEXT PRIMARY KEY,
      doctor_id TEXT NOT NULL,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('open', 'booked')),
      UNIQUE (doctor_id, date, time),
      FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS public_appointments (
      id TEXT PRIMARY KEY,
      reference TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      date TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      reference TEXT NOT NULL UNIQUE,
      doctor_id TEXT NOT NULL,
      doctor_name TEXT NOT NULL,
      department TEXT NOT NULL,
      patient_id TEXT NOT NULL,
      patient_name TEXT NOT NULL,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE,
      FOREIGN KEY (patient_id) REFERENCES patient_profiles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS opd_tokens (
      id TEXT PRIMARY KEY,
      token_number TEXT NOT NULL,
      doctor_id TEXT NOT NULL,
      doctor_name TEXT NOT NULL,
      department TEXT NOT NULL,
      room TEXT NOT NULL,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      queue_position INTEGER NOT NULL,
      estimated_wait_minutes INTEGER NOT NULL,
      patient_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE,
      FOREIGN KEY (patient_id) REFERENCES patient_profiles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS prescriptions (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL,
      doctor_id TEXT NOT NULL,
      doctor_name TEXT NOT NULL,
      department TEXT NOT NULL,
      date TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('draft', 'approved')),
      medicines_json TEXT NOT NULL,
      clinician_notes TEXT NOT NULL,
      source TEXT NOT NULL CHECK (source IN ('doctor-workspace', 'description-pad')),
      created_at TEXT NOT NULL,
      FOREIGN KEY (patient_id) REFERENCES patient_profiles(id) ON DELETE CASCADE,
      FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS medicine_doses (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL,
      prescription_id TEXT NOT NULL,
      medicine_name TEXT NOT NULL,
      strength TEXT NOT NULL,
      dosage TEXT NOT NULL,
      timing_slot TEXT NOT NULL,
      scheduled_time TEXT NOT NULL,
      duration_days INTEGER NOT NULL,
      day_number INTEGER NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('taken', 'pending', 'snoozed', 'skipped')),
      alarm_enabled INTEGER NOT NULL DEFAULT 1,
      appearance_json TEXT NOT NULL,
      instructions TEXT NOT NULL,
      regional_instruction_json TEXT NOT NULL,
      prescribed_by TEXT NOT NULL,
      FOREIGN KEY (patient_id) REFERENCES patient_profiles(id) ON DELETE CASCADE,
      FOREIGN KEY (prescription_id) REFERENCES prescriptions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS alarm_history (
      id TEXT PRIMARY KEY,
      dose_id TEXT NOT NULL,
      patient_id TEXT NOT NULL,
      medicine_name TEXT NOT NULL,
      scheduled_time TEXT NOT NULL,
      action TEXT NOT NULL,
      acted_at TEXT NOT NULL,
      via_voice INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (dose_id) REFERENCES medicine_doses(id) ON DELETE CASCADE,
      FOREIGN KEY (patient_id) REFERENCES patient_profiles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL,
      category TEXT NOT NULL,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      regional_preview_json TEXT NOT NULL,
      timestamp_label TEXT NOT NULL,
      read INTEGER NOT NULL DEFAULT 0,
      action_label TEXT,
      action_href TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (patient_id) REFERENCES patient_profiles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_preferences (
      user_id TEXT PRIMARY KEY,
      language TEXT NOT NULL,
      alarm_prefs_json TEXT NOT NULL,
      notification_prefs_json TEXT NOT NULL,
      active_patient_id TEXT NOT NULL,
      active_doctor_id TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS consultations (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL,
      doctor_id TEXT NOT NULL,
      scheduled_time TEXT NOT NULL,
      queue_status TEXT NOT NULL CHECK (queue_status IN ('waiting', 'in-progress', 'completed')),
      urgent INTEGER NOT NULL DEFAULT 0,
      symptom_summary_confirmed TEXT NOT NULL,
      ai_draft_summary TEXT NOT NULL,
      doctor_notes TEXT NOT NULL,
      timeline_json TEXT NOT NULL,
      FOREIGN KEY (patient_id) REFERENCES patient_profiles(id) ON DELETE CASCADE,
      FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS consultation_messages (
      id TEXT PRIMARY KEY,
      consultation_id TEXT NOT NULL,
      speaker TEXT NOT NULL CHECK (speaker IN ('patient', 'doctor')),
      original_text TEXT NOT NULL,
      original_lang TEXT NOT NULL,
      translated_text TEXT NOT NULL,
      target_lang TEXT NOT NULL,
      uncertain INTEGER NOT NULL DEFAULT 0,
      timestamp_label TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (consultation_id) REFERENCES consultations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS history_records (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      date TEXT NOT NULL,
      title TEXT NOT NULL,
      doctor_name TEXT,
      department TEXT,
      summary TEXT NOT NULL,
      details TEXT NOT NULL,
      source TEXT NOT NULL CHECK (source IN ('doctor-confirmed', 'patient-reported')),
      approved_for_patient INTEGER NOT NULL DEFAULT 1,
      prescription_id TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (patient_id) REFERENCES patient_profiles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS pad_drafts (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL,
      doctor_id TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      image_data_url TEXT NOT NULL,
      uploaded_image_url TEXT,
      notes TEXT NOT NULL,
      extracted_json TEXT NOT NULL,
      confirmed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (patient_id) REFERENCES patient_profiles(id) ON DELETE CASCADE,
      FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_slots_doctor_date ON doctor_slots(doctor_id, date);
    CREATE INDEX IF NOT EXISTS idx_doses_patient ON medicine_doses(patient_id);
    CREATE INDEX IF NOT EXISTS idx_notifs_patient ON notifications(patient_id, read);
    CREATE INDEX IF NOT EXISTS idx_history_patient_date ON history_records(patient_id, date DESC);
    CREATE INDEX IF NOT EXISTS idx_consultations_doctor ON consultations(doctor_id);
  `);

  // Safe migration for pre-existing SQLite databases created before genetic_markers_json was added
  const profileCols = db.prepare("PRAGMA table_info(patient_profiles)").all() as Array<{ name: string }>;
  if (!profileCols.some(col => col.name === "genetic_markers_json")) {
    db.exec("ALTER TABLE patient_profiles ADD COLUMN genetic_markers_json TEXT NOT NULL DEFAULT '[]';");
  }
}
