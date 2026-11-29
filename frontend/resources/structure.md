# BhashaCare frontend structure

The repository root contains the Git checkout and its ignore rules. The complete Next.js App Router application lives in `frontend/`. Run the following commands from that directory with Node.js 22 LTS or 24 LTS and npm.

```sh
npm ci
npm run dev
```

Open the local address printed by Next.js. The default is `http://localhost:3000`.

## Project layout

```text
frontend/
├── public/images/              Reference photography and developer cutouts
├── resources/
│   ├── design.md               Visual system and interaction notes
│   └── structure.md             Project layout and run instructions
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── appointments/route.ts   Appointment request endpoint
│   │   │   └── auth/route.ts           Demo sign-up and sign-in endpoint
│   │   ├── dashboard/page.tsx          Post-authentication hub for all 6 services
│   │   ├── services/
│   │   │   ├── medicine-alarm/page.tsx         Service 1: Medicine Alarm System
│   │   │   ├── medicine-notifications/page.tsx Service 2: Medicine Notifications
│   │   │   ├── doctor-interface/page.tsx       Service 3: Doctor Interface (role-protected)
│   │   │   ├── doctor-availability/page.tsx    Service 4: Doctor Availability Live Chart
│   │   │   ├── description-pad/page.tsx        Service 5: Description Pad (role-protected)
│   │   │   └── patient-history/page.tsx        Service 6: Patient History Description
│   │   ├── signin/page.tsx             Patient/clinician sign-in page
│   │   ├── signup/page.tsx             Patient/clinician sign-up page
│   │   ├── globals.css         Tailwind theme, layout, and breakpoints
│   │   ├── icon.svg            BhashaCare tab icon
│   │   ├── layout.tsx          Font, metadata, BhashaCareProvider shell
│   │   └── page.tsx            Landing page sections
│   ├── components/
│   │   ├── app-shell.tsx                Authenticated navigation, role guard, breadcrumbs, mobile nav
│   │   ├── appointment-form.tsx         Shared booking form and receipt
│   │   ├── audio-playback.tsx           Regional TTS / simulated audio player
│   │   ├── auth-view.tsx                Shared sign-up and sign-in view
│   │   ├── description-canvas.tsx       Touch/mouse/stylus handwriting canvas
│   │   ├── doctor-availability-parts.tsx Availability cards, slots, booking modal, OPD token
│   │   ├── doctor-workspace-parts.tsx   Patient summary, two-way voice panel, Rx editor
│   │   ├── language-selector.tsx        6-language selector (en/hi/mr/gu/bho/pa)
│   │   ├── medicine-alarm-parts.tsx     Medicine cards, upcoming alarm, full-screen demo alarm
│   │   ├── notification-card.tsx        Notification cards with regional audio preview
│   │   ├── patient-history-timeline.tsx Expandable history timeline cards
│   │   ├── site-header.tsx              Landing desktop and mobile navigation
│   │   ├── story-carousel.tsx           Patient story selector
│   │   ├── voice-assistant.tsx          Reusable voice-first assistant & waveform UI
│   │   └── ui/                          Button, Input, LoadingSkeleton, EmptyState, ErrorState, Dialogs
│   └── lib/
│       ├── appointments.ts     Date convention and request validation
│       ├── auth.ts             Auth payload validation and types
│       ├── content.ts          Landing page navigation, services, profiles, and stories
│       ├── languages.ts        Multilingual metadata and voice intent parser
│       ├── mock-data.ts        Seeded Indian clinical dataset across 9 departments
│       ├── services.ts         Async mock API adapters ready for backend replacement
│       ├── store.tsx           BhashaCareProvider + localStorage state sync
│       ├── types.ts            Centralized domain TypeScript schemas
│       └── utils.ts            Class-name merging for UI components
├── components.json             shadcn/ui registry settings and aliases
├── package.json                Scripts and dependencies
├── package-lock.json           Reproducible dependency versions
├── postcss.config.mjs          Tailwind CSS PostCSS plugin
└── tsconfig.json               TypeScript settings and @/ alias
```

## Build and checks

Development and production use Next.js’s Webpack option because the default Turbopack CSS worker exited during builds on this Windows workspace.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run typecheck` | Check TypeScript without emitting JavaScript |
| `npm run build` | Compile and type-check the production application |
| `npm start` | Serve a successful production build |

## Appointment requests

Both forms submit JSON to `POST /api/appointments` with `name`, `email`, and `date` fields. Dates use `YYYY-MM-DD`. The server checks the name, email, calendar date, and whether the date has passed in the clinic’s demo time zone of Asia/Kolkata.

The Node.js route writes one JSON file per accepted request under `frontend/.data/appointments/`. This local directory is excluded from Git and sits outside the public asset tree. The server returns HTTP 201 and a unique reference after the write succeeds. Invalid input returns 400. A storage failure returns 503 and leaves the form available for retry.

This storage model assumes one Node.js installation with a writable, persistent filesystem. Use sample data for local development. A deployed clinic workflow would need its own durable booking service.
