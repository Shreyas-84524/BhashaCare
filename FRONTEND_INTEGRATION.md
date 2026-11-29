# BhashaCare Frontend Integration Guide

This document describes the frontend service architecture, route structure, TypeScript contracts, shared state model, and backend API integration points for **BhashaCare**.

---

## 1. Architecture Overview

The Next.js App Router application lives in `frontend/`. Presentation components stay decoupled from data fetching and persistence through two centralized layers:

- **Typed Domain Schemas** (`src/lib/types.ts`) — Strict TypeScript interfaces for sessions, family patient profiles, doctors across 9 departments, slots, OPD tokens, medication doses, notifications, consultations, prescriptions, medical history records, and pad digitization candidates.
- **Async Service Adapter** (`src/lib/services.ts`) — Promise-based functions (`getPatientHistory`, `getDoctors`, `getDoctorAvailability`, `bookAppointment`, `getPrescriptions`, `approvePrescription`, `getMedicineSchedule`, `updateMedicineStatus`, `getNotifications`, `markNotificationAsRead`, `transcribeAudio`, `translateMessage`, `digitizePrescription`) simulating latency (`state.mockConfig.latencyMs`) and optional error states (`state.mockConfig.failNextRequest`).
- **Synchronized Client Store** (`src/lib/store.tsx`) — React Context (`BhashaCareProvider`) backed by `localStorage` (`bhashacare-state-v1`) and seeded from `src/lib/mock-data.ts`. Updates propagate immediately across all pages.

---

## 2. Routes & Access Control

| Route | Purpose | Role Access |
| --- | --- | --- |
| `/` | Landing page, services overview, stories, team, and appointment inquiry | Public |
| `/signup` | Account creation with role selector (`patient` \| `doctor`) and quick demo access | Public |
| `/signin` | Sign in with email/password or 1-click Patient / Doctor demo accounts | Public |
| `/dashboard` | Central hub linking all 6 services, live metrics, and Voice Care Assistant | Authenticated (`patient` / `doctor`) |
| `/services/medicine-alarm` | Service 1 — Medicine Alarm System & full-screen voice-acknowledged demo alarm | Authenticated (`patient` / `doctor`) |
| `/services/medicine-notifications` | Service 2 — Notification center, regional audio alerts, and delivery preferences | Authenticated (`patient` / `doctor`) |
| `/services/doctor-interface` | Service 3 — Queue, bilingual two-way consultation, and prescription editor | **Doctor only** (`requiredRole="doctor"`) |
| `/services/doctor-availability` | Service 4 — Live availability across 9 departments, slot booking, and OPD token card | Authenticated (`patient` / `doctor`) |
| `/services/description-pad` | Service 5 — Handwriting canvas, photo upload, simulated OCR review, and sign-off | **Doctor only** (`requiredRole="doctor"`) |
| `/services/patient-history` | Service 6 — Chronological history, My Health Story narrative, and voice assistant | Authenticated (`patient` / `doctor`) |

### Privacy & Clinical Guardrails Enforced in UI

- **Role Separation**: `AppShell` enforces `requiredRole="doctor"` on `/services/doctor-interface` and `/services/description-pad`. Patients attempting direct route navigation see a protected access gate.
- **No Adherence Exposure in Doctor View**: The Doctor Interface never displays private `MedicineDose.status` or adherence percentages.
- **Human-in-the-Loop Prescribing**: Simulated OCR (`digitizePrescription`) highlights uncertain tokens and requires explicit doctor edits and confirmation via `approvePrescription()` before committing.
- **AI Summary Separation**: `ConsultationSession.aiDraftSummary` is rendered in a read-only container visually distinct from editable clinician `doctorNotes`.

---

## 3. Cross-Page State Synchronization

| Trigger Action | Source Service | Synchronized State Effects |
| --- | --- | --- |
| Confirm Appointment Slot | Doctor Availability (`bookAppointment`) | Marks slot `booked`, issues/updates `opdToken`, appends `appointments`, adds unread appointment `AppNotification`. |
| Approve Prescription | Doctor Interface / Description Pad (`approvePrescription`) | Saves `Prescription`, appends `MedicineDose` entries to Medicine Alarms, adds doctor-confirmed `HistoryRecord`, adds unread prescription `AppNotification`. |
| Mark Dose Taken / Snoozed / Skipped | Medicine Alarm (`updateMedicineStatus`) | Updates dose status, logs `AlarmHistoryEntry` (with voice-ack flag), updates Dashboard completion counter. |
| Mark Notification Read | Medicine Notifications (`markNotificationAsRead`) | Updates unread count badge in global header navigation and Dashboard tile. |
| Change Doctor Live Status | Doctor Interface (`setDoctorStatus`) | Updates doctor status and wait estimate immediately on Doctor Availability Live Chart. |
| Log Patient Symptom Update | Patient History | Appends `patient-reported` entry tagged as unverified separately from `doctor-confirmed` entries. |

---

## 4. Proposed Backend API Mapping

Backend developers can replace the body of each function in `src/lib/services.ts` with HTTP requests while keeping UI components unchanged:

| Mock Function (`src/lib/services.ts`) | Proposed REST Endpoint | Request / Response Contract |
| --- | --- | --- |
| `POST /api/auth` (implemented locally) | `POST /api/auth/signup`, `POST /api/auth/signin` | `{ mode, name?, email, password, role }` → `{ user: SessionUser }` (replace local `.data/users` JSON files with JWT/session cookie + DB) |
| `POST /api/appointments` (implemented locally) | `POST /api/appointments` | `{ name, email, date }` → `{ reference }` |
| `getMedicineSchedule(patientId)` | `GET /api/patients/:patientId/doses` | Returns `MedicineDose[]` ordered by `scheduledTime` |
| `updateMedicineStatus(doseId, status, viaVoice)` | `PATCH /api/doses/:doseId/status` | `{ status, viaVoice }` → updated dose & alarm log entry |
| `getNotifications(patientId)` | `GET /api/patients/:patientId/notifications` | Returns `AppNotification[]` |
| `markNotificationAsRead(id)` | `PATCH /api/notifications/:id/read` | Marks read and returns updated unread count |
| `getDoctors(filters)` / `getDoctorAvailability(id, date)` | `GET /api/doctors` & `GET /api/doctors/:id/availability?date=YYYY-MM-DD` | Returns `DoctorProfile[]` and `DoctorSlot[]` |
| `bookAppointment(input)` | `POST /api/bookings` | `{ doctorId, patientId, date, time, reason }` → `{ booking, opdToken, notification }` |
| `approvePrescription(input)` | `POST /api/prescriptions` | `{ patientId, doctorId, medicines, clinicianNotes, source }` → `{ prescription }` (server fans out doses, history, and notification) |
| `getPatientHistory(patientId)` | `GET /api/patients/:patientId/history` | Returns `HistoryRecord[]` filtered by patient access approval |
| `transcribeAudio(audio, language)` | `POST /api/voice/transcribe` | Multipart audio + `language` (`en\|hi\|mr\|gu\|bho\|pa`) → `{ transcript, intent }` |
| `translateMessage(text, from, to)` | `POST /api/voice/translate` | `{ text, fromLang, toLang }` → `{ translatedText, uncertain }` |
| `digitizePrescription(image, hint)` | `POST /api/ocr/prescription` | Multipart/base64 canvas or uploaded photo → `{ candidates: ExtractedMedicineCandidate[] }` |

---

## 5. Voice, Speech, & External Integrations

- **Speech Recognition & TTS (`VoiceAssistant`, `AudioPlayback`)**: Uses browser `SpeechRecognition` / `webkitSpeechRecognition` and `window.speechSynthesis` when available, with deterministic simulated transcript prompts and Web Audio chime fallback when browser mic permissions or regional voices (especially Bhojpuri `bho`) are unavailable.
- **Unconnected External Channels**:
  - **WhatsApp Family Alerts** in Notification Preferences is explicitly marked **Not connected yet** and awaits backend WhatsApp Business API webhook integration.
  - **Locked-screen / Background Alarms** require native mobile push/local-notification scheduling outside web browser runtime.
