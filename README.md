# niramaya-web

The doctor dashboard of Niramaya, a clinic decision-support system. Doctors use it to run the front desk, read a patient's chart, scribe a consult, write a prescription with safety checks, ask questions of the record, and watch patients between visits.

Capstone project, Thapar Institute of Engineering and Technology, Patiala (CPG 2026-28).

## How it fits

Niramaya is split across repositories in the `niramaya-private` GitHub organisation:

| Repo | Role |
|---|---|
| niramaya-api | Backend and system of record (FastAPI, Postgres with pgvector, Neo4j) |
| niramaya-web | This repo, the doctor dashboard |
| niramaya-admin | Admin and management console |
| niramaya-ios | Patient app (SwiftUI, HealthKit) |
| niramaya-bot | Telegram patient bot |
| niramaya-firmware | Desk device (ESP32-S3) and simulator |
| niramaya-infra | AWS infrastructure (Terraform) |
| niramaya-docs | Spec, API contract, demo script |

This app is a thin client. It holds no clinical logic: the API decides, and the UI renders what it returns. The browser only talks to its own origin. Next.js rewrites `/api/*` to `API_URL` (see `next.config.mjs`), and on AWS the reverse proxy sends `/api` straight to the API. Every response uses one envelope, `{data, error: {code, message}, meta}`, which `src/lib/api.ts` unwraps into typed results or an `ApiError` carrying the stable error code.

## Stack

- Next.js 15 (App Router, standalone output), React 18, TypeScript
- Tailwind CSS 3 with design tokens in `src/app/tokens.css`
- Radix primitives, class-variance-authority, Geist font
- GSAP for the landing page, DiceBear for avatars, qr-scanner for desk check-in
- pnpm, Docker (Node 22)

## Features

- **Live desk** (`/desk`): the day's appointments and arrivals, check-in by QR scan, document capture through a paired desk device, live updates over WebSocket.
- **Patient chart** (`/patients`, `/patients/[id]`): profile, conditions, allergies, medications, labs, documents, prescriptions, visit summaries, care plan, and messages to the patient. Access is consent-gated; a missing consent is shown as its own screen, with a break-glass path.
- **Consult scribe** (`/consults/[id]`): records the visit, streams speech to text, builds a transcript with optional speaker enrolment, and extracts a draft of notes and orders. A history-at-a-glance panel sits beside it.
- **Prescription with safety checks**: a medicine editor inside the consult. The API runs the risk checks (allergies, interactions, conditions) and the UI shows the flags; the doctor can override with a reason. Finalising produces a prescription PDF and a wrap-up that can be sent to the patient.
- **Ask the record** (`/assistant` and the floating agent): a scoped assistant that answers from the chart and the knowledge base with citations, or refuses. It streams its answer, supports voice in and out, and asks for confirmation (with undo) before it acts.
- **Patient monitoring**: vitals trends, dose adherence by day, and a monitoring summary on the chart.
- **Knowledge** (`/knowledge`): clinic rules and cases, drafted from plain language and confirmed by a clinician.
- **Admin** (`/admin`): visible to the admin role only.
- Sign in with an emailed one-time code. Command palette (`Cmd/Ctrl K`), shortcut sheet (`?`), `g` then `d`, `p`, `c`, `k`, `a` to jump, `n` for notifications, `u` to undo.

Machine output (transcripts, extracted orders, summaries) is shown as a draft until a clinician confirms it. Draft is a dashed chip, Confirmed a solid one, and Unknown is a dash, never shown as OK.

## Run locally

Requirements: Node 22 and pnpm. The API must be running, normally from niramaya-api with `docker compose up`.

```
pnpm install
pnpm dev            # http://localhost:3000
pnpm build && pnpm start
pnpm lint
```

Environment variables (set in `.env.local`, which is gitignored):

| Name | Purpose |
|---|---|
| `API_URL` | Where `/api` is proxied to. Defaults to `http://localhost:8000`. |
| `NEXT_PUBLIC_WS_URL` | Optional WebSocket base URL, for live desk updates and live speech. |

Docker: `docker build --build-arg API_URL=http://api:8000 -t niramaya-web .` builds a standalone image, which serves on port 3000.

## Project structure

```
src/
  app/                 App Router pages
    (app)/             signed-in screens: desk, patients, consults, knowledge, assistant, admin
    login/             one-time code sign in
    tokens.css         design tokens
  components/
    app/               shell, primitives, motion, shortcuts, notifications
    consult/           recorder, transcript, notes, medicine editor, review
    agent/             floating agent, citations, voice playback
    landing/           public landing page
    login/ shadcn/ ui/ art/ mascot/
  lib/                 api client (api.ts), ws.ts, sse.ts, auth, types, voice, formatting
  i18n/                en.json, hi.json, site-en.json, site-hi.json
public/                static art and the audio worklet
```

## i18n

All user-facing text comes from the catalogue in `src/i18n`, through `useT()`. English and Hindi are supported; the choice is saved in the browser. A missing key falls back to English. Strings are never hard-coded in components.

## Desktop only

The dashboard is designed for desktop screens. Mobile layouts are not supported.

## Team

Om Rajpal, Jasvin Taneja, Dhruv Gupta, Mudrika Kumawat, Jasleen Kaur. Mentor: Dr. Payal Mittal.

---

Niramaya is decision support only and uses synthetic data only. It is not a medical device.
