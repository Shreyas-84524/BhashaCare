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
├── public/images/              Reference photography and specialist portraits
├── resources/
│   ├── design.md               Visual system and interaction notes
│   └── structure.md             Project layout and run instructions
├── src/
│   ├── app/
│   │   ├── api/appointments/route.ts   Appointment request endpoint
│   │   ├── globals.css         Tailwind theme, layout, and breakpoints
│   │   ├── icon.svg            BhashaCare tab icon
│   │   ├── layout.tsx          Font, metadata, and document shell
│   │   └── page.tsx            Landing page sections
│   ├── components/
│   │   ├── appointment-form.tsx       Shared booking form and receipt
│   │   ├── site-header.tsx            Desktop and mobile navigation
│   │   ├── story-carousel.tsx         Patient story selector
│   │   └── ui/                        Customizable shadcn/ui Button and Input
│   └── lib/
│       ├── appointments.ts     Date convention and request validation
│       ├── content.ts          Navigation, services, profiles, and stories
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
