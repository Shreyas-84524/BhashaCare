# BhashaCare+ — Voice-First Multilingual Healthcare Platform

**BhashaCare** is a full-stack, voice-first multilingual healthcare web application designed for Indian patients, family caregivers, and clinicians across 6 languages (**English, Hindi, Marathi, Gujarati, Bhojpuri, and Punjabi**).

---

## Architecture Overview

- **Frontend (`frontend/`)**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons.
- **Backend (`backend/`)**: Express.js, TypeScript, Zod validation, JWT (`httpOnly` cookies + `Bearer` token), `scrypt` password hashing, Helmet, CORS, and SQLite (`node:sqlite`).
- **Vercel Deployment Ready**: Includes `backend/api/index.ts` and `backend/vercel.json` so both `frontend/` and `backend/` can be deployed directly to Vercel.

---

## Folder Structure

```text
BhashaCare/
├── backend/
│   ├── api/index.ts                  # Vercel serverless entrypoint
│   ├── vercel.json                   # Vercel rewrite rules for Express API
│   ├── .env.example                  # Backend environment variables template
│   ├── package.json
│   └── src/
│       ├── app.ts                    # Express app, CORS, Helmet, routes, auto-seed
│       ├── server.ts                 # Local HTTP server entrypoint (port 4000)
│       ├── config/env.ts             # Environment configuration
│       ├── db/
│       │   ├── connection.ts         # SQLite connection & transaction helper
│       │   ├── path.ts               # Local vs Vercel (/tmp) DB path resolver
│       │   ├── schema.ts             # Relational SQLite schema & indexes
│       │   ├── seed.ts               # Idempotent demo data seeder & reset
│       │   └── queries.ts            # Typed database query mappers
│       ├── middleware/
│       │   ├── auth.ts               # JWT verification & RBAC role guards
│       │   └── error.ts              # Zod & HTTP error handlers
│       ├── routes/                   # Modular REST API routers
│       └── scripts/
│           ├── seed.ts               # npm run db:seed
│           ├── reset.ts              # npm run db:reset
│           └── verify-e2e.ts         # Automated API integration tests
├── frontend/
│   ├── .env.example                  # Frontend environment variables template
│   ├── package.json
│   └── src/
│       ├── app/                      # Landing, auth, dashboard & 6 service pages
│       ├── components/               # Preserved UI & service components
│       └── lib/
│           ├── api.ts                # Fetch client with credentials & JWT support
│           ├── services.ts           # Backend API adapter functions
│           └── store.tsx             # Backend-synchronized React Context store
├── FRONTEND_INTEGRATION.md
└── README.md
```

---

## Environment Variables

### Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env`:
```env
PORT=4000
NODE_ENV=development
FRONTEND_ORIGIN=http://localhost:3000
JWT_SECRET=bhashacare-dev-jwt-secret-change-in-production
JWT_EXPIRES_IN=7d
DB_PATH=./data/bhashacare.db
DEMO_MODE=true
# Optional: enables live Gemini translation when provided
# GEMINI_API_KEY=
```

### Frontend (`frontend/.env.local`)
Copy `frontend/.env.example` to `frontend/.env.local`:
```env
NEXT_PUBLIC_API_URL=http://localhost:4000
```

---

## Local Installation & Startup

> **Prerequisites**: Node.js `>= 22.0.0` (uses built-in `node:sqlite`) and `npm`.

### 1. Install Dependencies
```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 2. Seed the Database
```bash
cd backend
npm run db:seed
```
To reset and reseed the demo database at any time (development / demo mode only):
```bash
cd backend
npm run db:reset
```

### 3. Start Backend & Frontend
Open two terminals:

**Terminal 1 — Backend (`http://localhost:4000`)**
```bash
cd backend
npm run dev
```

**Terminal 2 — Frontend (`http://localhost:3000`)**
```bash
cd frontend
npm run dev
```

For production builds locally:
```bash
cd backend && npm run build && npm run start
cd frontend && npm run build && npm run start
```

---

## Deploying to Vercel

Deploy `backend/` and `frontend/` as two linked Vercel projects from the same GitHub repository:

1. **Deploy Backend Project**
   - Import the repo in Vercel and set **Root Directory** to `backend`.
   - Set **Node.js Version** to `22.x` in Project Settings.
   - Add environment variables:
     - `NODE_ENV=production`
     - `JWT_SECRET=<strong-random-secret>`
     - `DEMO_MODE=true` (keep `true` for hackathon demo login/reset, or `false` for strict production)
     - `FRONTEND_ORIGIN=https://<your-frontend-domain>.vercel.app`
     - `ALLOW_VERCEL_PREVIEWS=true` (optional, for preview URLs)
   - Deploy and copy the backend URL (e.g. `https://bhashacare-api.vercel.app`).
   - *Note*: On Vercel serverless runtime, SQLite runs in `/tmp/bhashacare.db` and automatically seeds on cold start. For persistent multi-region cloud storage across serverless cold starts, connect a hosted database or run `backend/` on a persistent Node host (e.g. Render/Railway).

2. **Deploy Frontend Project**
   - Import the repo again in Vercel and set **Root Directory** to `frontend`.
   - Add environment variable:
     - `NEXT_PUBLIC_API_URL=https://<your-backend-domain>.vercel.app`
   - Deploy!

---

## Demo Login Credentials (`DEMO_MODE=true`)

| Role | Name | Email | Password |
| --- | --- | --- | --- |
| **Patient** | Asha Sharma | `asha@bhashacare.demo` | `PatientDemo@123` |
| **Caregiver / Patient** | Rohan Sharma | `rohan@bhashacare.demo` | `CaregiverDemo@123` |
| **Doctor (General Medicine)** | Dr. Rajesh Kulkarni | `doctor@bhashacare.demo` | `DoctorDemo@123` |
| **Doctor (Cardiology)** | Dr. Priya Deshmukh | `priya.deshmukh@bhashacare.demo` | `DoctorDemo@123` |

---

## REST API Endpoints

### Auth & Workspace
- `GET /api/health` — Backend health & demo mode status
- `POST /api/auth/signup` / `POST /api/auth/signin` / `POST /api/auth` — Register or sign in with scrypt-hashed password + JWT
- `POST /api/auth/demo` — Demo login by role (`{ role: "patient" | "doctor" }`, `DEMO_MODE=true` only)
- `POST /api/auth/signout` — Clear auth session cookie
- `GET /api/auth/me` — Current authenticated user
- `GET /api/workspace` — Hydrate role-scoped workspace state
- `PATCH /api/preferences` — Persist language, active patient/doctor, alarm & notification preferences
- `POST /api/demo/reset` — Reset & reseed database (`DEMO_MODE=true` only)

### Public Appointments
- `POST /api/appointments` — Submit landing-page appointment inquiry
- `GET /api/appointments` — List public inquiries (authenticated)

### Medicine Alarms & Notifications
- `GET /api/patients/:patientId/doses` — Prescribed medication schedule
- `GET /api/patients/:patientId/alarm-history` — Logged dose/voice-acknowledgment history
- `PATCH /api/doses/:doseId/status` — Mark dose `taken | pending | snoozed | skipped` (with `viaVoice` flag)
- `PATCH /api/doses/:doseId/alarm` — Enable/mute dose alarm
- `GET /api/patients/:patientId/notifications` — List patient notifications
- `PATCH /api/notifications/:id/read` — Mark notification read
- `POST /api/patients/:patientId/notifications/read-all` — Mark all read
- `POST /api/patients/:patientId/notifications/simulate` — Trigger simulated alert (`upcoming | missed | caregiver`)

### Doctors, Availability & OPD Tokens
- `GET /api/doctors` — Filter doctors by `department`, `query`, `language`
- `GET /api/doctors/:id/availability?date=YYYY-MM-DD` — Live status, wait time, and slots
- `PATCH /api/doctors/:id/status` — Update doctor live status (**Doctor role only**)
- `POST /api/bookings` — Book open slot, generate OPD token, and create notification
- `POST /api/opd-token/advance` — Advance live OPD queue position

### Patient History, Consultations, Prescriptions & AI/OCR
- `GET /api/patients/:patientId/history` — Chronological medical history
- `POST /api/patients/:patientId/history/symptoms` — Add patient-reported symptom update
- `GET /api/patients/:patientId/prescriptions` — List prescriptions
- `POST /api/prescriptions` — Approve prescription (**Doctor role only** — atomically creates doses, history entry & notification)
- `GET /api/consultations` — Clinician consultation queue (**Doctor role only**)
- `PATCH /api/consultations/:id` — Update queue status & clinician notes (**Doctor role only**)
- `POST /api/consultations/:id/messages` — Append bilingual consultation message (**Doctor role only**)
- `GET /api/pad-drafts` / `POST /api/pad-drafts` / `DELETE /api/pad-drafts/:id` — Handwritten pad drafts (**Doctor role only**)
- `POST /api/voice/transcribe` — Voice command intent parsing
- `POST /api/voice/translate` — Two-way clinical translation (uses Gemini when `GEMINI_API_KEY` is set, otherwise deterministic demo fallback)
- `POST /api/ocr/prescription` — Simulated prescription OCR extraction requiring clinician sign-off

---

## Automated Verification

Run the end-to-end backend API verification suite:
```bash
cd backend
npx tsx src/scripts/verify-e2e.ts
```
