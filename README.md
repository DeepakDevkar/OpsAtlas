<div align="center">
  <h1>⚡ OpsAtlas</h1>
  <h3>Engineering Knowledge &amp; Operations Handover Platform</h3>
  <p><strong>Centralize engineering knowledge. Make service ownership visible. Make operational handovers accountable.</strong></p>
  <p>
    <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-MERN-yellow?logo=javascript&logoColor=black">
    <img alt="React" src="https://img.shields.io/badge/React_19-Vite-61DAFB?logo=react&logoColor=black">
    <img alt="Node.js" src="https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js&logoColor=white">
    <img alt="Express" src="https://img.shields.io/badge/Express-REST%20API-000000?logo=express">
    <img alt="MongoDB" src="https://img.shields.io/badge/MongoDB-Mongoose_9-47A248?logo=mongodb&logoColor=white">
  </p>
  <p>
    <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind_CSS-UI-06B6D4?logo=tailwindcss&logoColor=white">
    <img alt="Testing" src="https://img.shields.io/badge/Tests-Vitest%20%7C%20Supertest-6E9F18">
    <img alt="Architecture" src="https://img.shields.io/badge/Architecture-Modular%20Monolith-5965F2">
    <img alt="Assessment" src="https://img.shields.io/badge/Project-Technical%20Assessment-blue">
  </p>
  <p>
    <a href="OpsAtlas_Final_Project_Demonstration.mp4"><strong>▶ Watch the final demonstration (1080p)</strong></a>
    &nbsp;·&nbsp;
    <a href="docs/architecture.md">Architecture</a>
    &nbsp;·&nbsp;
    <a href="docs/api.md">API documentation</a>
    &nbsp;·&nbsp;
    <a href="docs/testing.md">Testing</a>
  </p>
</div>

---

## Overview

OpsAtlas is a fictional engineering knowledge and operations handover platform built as a JavaScript MERN modular monolith. It gives engineering teams a shared workspace to register services, maintain versioned runbooks and technical guides, monitor operational readiness using live MongoDB aggregations, and transfer on-call responsibilities between outgoing and incoming engineers with formal acknowledgment and auditability.

The project focuses on three core operational needs:

- **Knowledge continuity:** technical documentation and runbooks remain organized, searchable, review-tracked, and versioned with immutable snapshots.
- **Service ownership:** teams can see which services exist, their lifecycle status, their technology stack, and who owns them.
- **Accountable handovers:** responsibility transfers include actionable checklist items linked to published runbooks, formal acknowledgment restricted to the designated incoming engineer, and an immutable audit trail.

OpsAtlas is an independent assessment prototype. It is not an official Frigga Cloud product and does not connect to Frigga's internal systems or customer infrastructure.

## Application Screenshots

The screenshots below are still frames extracted directly from the final `OpsAtlas_Final_Project_Demonstration.mp4` recording using fictional **Northstar Engineering** demo data. The dedicated `60px` bottom video-caption strip has been cropped from each image (`1920 × 1020`) to keep the interface completely unobstructed.

### Sign-in and product introduction

![OpsAtlas login and product introduction](docs/screenshots/01-login-and-introduction.jpg)

### Team workspace and role management

![OpsAtlas team workspace](docs/screenshots/02-team-workspace.jpg)

### Operational readiness dashboard

![OpsAtlas operational readiness dashboard](docs/screenshots/03-operational-readiness-dashboard.jpg)

The dashboard computes service ownership coverage, documentation coverage, runbook review status, handover status (including pending acknowledgments), action item monitoring (pending, overdue, and completed), and services requiring attention directly from MongoDB with transparent calculation formulas.

### Global command palette (`Ctrl+K` / `⌘K`)

![OpsAtlas command palette quick search](docs/screenshots/04-command-palette.jpg)

### Service registry

![OpsAtlas service registry](docs/screenshots/05-service-registry.jpg)

### Split-screen runbook editor with live Markdown preview

![OpsAtlas runbook editor and live preview](docs/screenshots/06-runbook-editor-live-preview.jpg)

### Published runbook with review and export controls

![OpsAtlas published runbook](docs/screenshots/07-published-runbook.jpg)

### Incoming engineer handover acknowledgment

![OpsAtlas handover acknowledgment confirmation](docs/screenshots/08-handover-acknowledgment.jpg)

### Immutable audit activity

![OpsAtlas audit activity timeline](docs/screenshots/09-audit-activity.jpg)

### Live readiness update after review, service addition, and acknowledgment

![OpsAtlas updated operational readiness dashboard](docs/screenshots/10-updated-readiness-dashboard.jpg)

## Demonstration Video

The final narrated demonstration video is **3 minutes and 24 seconds** long in native **1920 × 1080 (16:9)** landscape format with H.264 video, normalized 48 kHz AAC voiceover narration, masked passwords throughout, and captions placed in a dedicated footer strip so no interface element is obscured.

**[▶ Watch OpsAtlas_Final_Project_Demonstration.mp4](OpsAtlas_Final_Project_Demonstration.mp4)**

The walkthrough covers:

1. Product introduction and masked demo owner sign-in
2. Team workspace and role management (`OWNER`, `EDITOR`, `VIEWER`)
3. Operational Readiness Dashboard KPIs, SVG donut charts, and transparent coverage formulas
4. Live **Mark reviewed** workflow and dynamic `reviewWindowDays` recalculation
5. Global **`Ctrl+K` Command Palette** cross-resource search
6. Service Registry (Grid/List toggle) and registering an unowned service to trigger live `67%` recalculation and attention flags
7. Split-screen Markdown Runbook Editor with starter templates, live preview, publication, copy/`.md`/print export, and review metadata
8. Operational Handover lifecycle stepper, checklist progress monitoring, and status filters
9. **Incoming engineer sign-in & formal acknowledgment:** signing out of `OWNER`, signing in as the designated incoming engineer (`Sam Rivera`, `VIEWER`), submitting an acknowledgment note, showing the confirmation banner, signing back in as `OWNER` to verify the immutable `HANDOVER ACKNOWLEDGED` audit event, and returning to the dashboard to confirm `PENDING ACKS: 0`
10. Clean OpsAtlas closing title card

## Core Features

### 1. Authentication and team workspace

- User registration and sign-in with bcrypt password hashing and HTTP-only, `SameSite=Strict` JWT cookies (`Secure` in production).
- Origin validation, Helmet security headers, CORS, and route-level rate limiting.
- Team creation, inline rename, empty-team deletion protection, and membership management (`OWNER`, `EDITOR`, `VIEWER`).
- All resource and cross-team access enforced server-side against active team membership.

### 2. Service registry

- Register, view, search, filter by lifecycle (`PLANNED`, `ACTIVE`, `MAINTENANCE`, `DEPRECATED`), update, and safely delete unreferenced services.
- Grid and list view toggle, technology chips, stacked owner avatars, and linked knowledge list on service details.
- Validates that all service owners are active members of the owning team.

### 3. Engineering knowledge and runbooks

- Author `runbook`, `guide`, `decision`, `troubleshooting`, and `sop` documents with draft and published states.
- Split-screen Markdown editor (`Write | Split | Preview`) with formatting toolbar, starter templates, word count/read time, and sanitized rendering via `react-markdown` + `rehype-sanitize`.
- One-click **Copy**, **`.md` download**, and **Print** actions.
- Immutable revision history recorded on every edit and publication, with optimistic concurrency checks (`expectedRevision`).
- Runbook review tracking (`lastReviewedAt`, `lastReviewedBy`, `reviewIntervalDays`) via `POST /api/knowledge/:knowledgeId/review` (`OWNER`/`EDITOR`, published documents only).

### 4. Operational handovers

- Create, edit (drafts), publish, and close handovers between active outgoing (`fromUserId`) and incoming (`toUserId`) members of the same team.
- Visual lifecycle stepper (`draft → published → closed`), shift window display, and operational notes.
- Checklist action items with assignees, priorities (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`), statuses (`OPEN`, `IN_PROGRESS`, `BLOCKED`, `DONE`), due dates, optional linked published runbooks, completion progress bar, and status filters.
- Formal acknowledgment strictly restricted to the designated `toUserId` while published; duplicate acknowledgments return `409`.

### 5. Operational readiness dashboard

- Computed server-side in `GET /api/teams/:teamId/dashboard` using 4 parallel team-scoped MongoDB aggregation pipelines (`$facet`/`$lookup`) plus 1 owner-only audit read.
- **Service ownership coverage:** total, owned, unowned, percentage (`null` when 0 services), and displayed formula.
- **Documentation coverage:** services with/without published runbooks, percentage, total published documents, and draft documents (`0` for `VIEWER`).
- **Runbook review status:** `neverReviewed`, `overdueReview`, `recentlyReviewed`, `requiringReview`, review dates, inline **Mark reviewed** button, and validated optional `reviewWindowDays` (`1`–`365`).
- **Handover status:** total, drafts (`0` for `VIEWER`), published, `pendingAcknowledgments`, and completed (`closed`).
- **Action item monitoring:** pending, overdue (non-`DONE` with `dueAt < now`), and completed counts plus status breakdown.
- **Services requiring attention:** flags services missing owners (`MISSING_OWNER`), missing published runbooks (`MISSING_RUNBOOK`), or with runbooks due for review (`RUNBOOK_REVIEW_DUE`).
- Zero arbitrary AI scores or hardcoded/mock analytics.

### 6. Audit activity and global command palette

- Immutable `AuditEvent` records written transactionally for handover creation, updates, publication, checklist changes, acknowledgment, and closure.
- No passwords, tokens, or secrets stored in audit metadata; audit endpoint restricted strictly to `OWNER`.
- Global **`Ctrl+K` / `⌘K` Command Palette** for instant search across services, published knowledge, handovers, and quick navigation.

## Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| Frontend | React 19, Vite 6, JavaScript | Single-page application and build tooling |
| Styling | Tailwind CSS 3, custom CSS design system | Responsive glassmorphic UI, Markdown & print styles |
| Routing | React Router 7 | Client-side routing and protected layouts |
| API client | Axios | Credentialed JSON REST requests |
| Markdown | `react-markdown`, `rehype-sanitize` | Safe sanitized Markdown preview & rendering |
| Backend | Node.js 20+, Express 4 | Modular REST API and middleware pipeline |
| Database | MongoDB, Mongoose 9 | Persistent collections, indexes, transactions, aggregations |
| Security | bcrypt, JWT, Helmet, CORS, `express-rate-limit` | Authentication, cookies, origin checks, API hardening |
| Testing | Vitest, React Testing Library, `node:test`, Supertest, `mongodb-memory-server` | Frontend interaction and backend replica-set integration tests |
| AI-assisted development | CodeZero, GitHub Copilot | Planning, implementation, debugging, and verification assistance |

## Architecture

OpsAtlas uses a modular monolith organized into `frontend/` and `backend/` npm workspaces. The frontend communicates with the Express API over credentialed JSON REST requests, and the backend enforces active team membership, role authorization, parent-child team scoping, and MongoDB transactions for multi-document operations.

```mermaid
flowchart TD
    U[Team member in browser] --> W[React + Vite frontend]
    W -->|Axios / Credentialed JSON REST| A[Express API]
    A --> M[Auth, Origin & Role middleware]
    M --> C[Feature controllers & validation]
    C --> D[Mongoose models & aggregations]
    D --> DB[(MongoDB)]
    C --> AU[Immutable AuditEvent log]
    AU --> DB
```

### Repository structure

```text
OpsAtlas/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── CommandPalette.jsx
│   │   │   └── ui.jsx
│   │   ├── features/
│   │   │   ├── dashboard/DashboardPage.jsx
│   │   │   ├── handovers/HandoverPages.jsx
│   │   │   ├── knowledge/KnowledgePages.jsx
│   │   │   └── services/ServicePages.jsx
│   │   ├── lib/api.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── styles.css
│   ├── tests/pages.test.jsx
│   └── package.json
├── backend/
│   ├── scripts/
│   │   ├── dev-memory.js
│   │   └── seed-demo.js
│   ├── src/
│   │   ├── config/
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── dashboard/
│   │   │   ├── handovers/
│   │   │   ├── knowledge/
│   │   │   ├── services/
│   │   │   └── teams/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── utils/
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/
│   │   ├── acceptance.test.js
│   │   ├── auth.test.js
│   │   ├── handovers.test.js
│   │   ├── health.test.js
│   │   ├── knowledge.test.js
│   │   ├── readiness.test.js
│   │   └── seed-safety.test.js
│   └── package.json
├── docs/
│   ├── screenshots/
│   ├── api.md
│   ├── architecture.md
│   ├── codezero-development-log.md
│   ├── database-schema.md
│   └── testing.md
├── OpsAtlas_Final_Project_Demonstration.mp4
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## Data Model

| Collection | Responsibility |
|---|---|
| `users` | User identity, normalized unique email, hidden bcrypt `passwordHash`, account status |
| `teams` | Team workspaces with unique slug |
| `teammemberships` | Active user-to-team membership and role (`OWNER`, `EDITOR`, `VIEWER`) |
| `services` | Engineering service records, technologies, lifecycle status, team-validated owners |
| `knowledgeitems` | Runbooks and technical documents, optional `lastReviewedAt`, `lastReviewedBy`, `reviewIntervalDays` |
| `knowledgerevisions` | Immutable revision snapshots created on draft/edit/publish |
| `handovers` | Operational responsibility transfers (`draft`, `published`, `closed`) |
| `handoveritems` | Checklist/action items, priorities, statuses, due dates, optional linked published runbook |
| `handoveracknowledgments` | Incoming engineer acknowledgment records (unique per handover/user) |
| `auditevents` | Immutable team-scoped operational activity history |

## Roles and Permissions

| Capability | OWNER | EDITOR | VIEWER |
|---|:---:|:---:|:---:|
| View team services & dashboard metrics | ✓ | ✓ | ✓ |
| Manage team name, deletion (empty only), membership & roles | ✓ | — | — |
| Create, update, and delete unlinked services | ✓ | ✓ | — |
| Create, update, publish, and mark reviewed knowledge/runbooks | ✓ | ✓ | — |
| View draft knowledge, draft handovers, and draft action items | ✓ | ✓ | — |
| Create, edit (draft), publish, and close handovers | ✓ | ✓ | — |
| View published/closed handovers | ✓ | ✓ | ✓ |
| Acknowledge a published handover when designated as `toUserId` | ✓\* | ✓\* | ✓\* |
| View administrative audit history | ✓ | — | — |

`\*` Acknowledgment is permitted only when the authenticated caller matches `handover.toUserId`. Backend authorization is authoritative; frontend controls are only for usability.

## Getting Started

### Prerequisites

- Node.js 20 or newer and npm.
- MongoDB Atlas or a local MongoDB replica set (or use zero-config in-memory demo mode below).

### 1. Clone and install dependencies

```bash
git clone https://github.com/DeepakDevkar/OpsAtlas.git
cd OpsAtlas
npm install
```

### 2A. Quick start — zero-config in-memory demo mode

No `.env` or external MongoDB instance is required. This starts a disposable in-memory MongoDB replica set pre-seeded with the fictional Northstar Engineering dataset alongside the Vite frontend:

```bash
npm run dev:memory
```

| Component | Local URL |
|---|---|
| React frontend | `http://localhost:5173` |
| Express API | `http://localhost:5000` |
| Health check | `http://localhost:5000/api/health` |

*(If ports `5000` or `5173` are occupied, set `PORT`, `CLIENT_URL`, and `VITE_API_URL`.)*

### 2B. Standard development setup (MongoDB Atlas or local replica set)

Copy `.env.example` to `.env`:

```powershell
Copy-Item .env.example .env
```

Set at minimum:

| Variable | Description |
|---|---|
| `MONGODB_URI` | Connection string for an isolated development database containing `dev`, `development`, `local`, `test`, or `demo` |
| `JWT_SECRET` | Private random secret of at least 32 characters |
| `OPSATLAS_DEMO_SEED_HOST` | Exact hostname from `MONGODB_URI` when running `npm run seed:dev` |

Start both frontend and API:

```bash
npm run dev
```

**Never commit `.env`, database credentials, JWT secrets, or production configuration.**

## Fictional Development Demo Data

The seed script (`backend/scripts/seed-demo.js`) refuses to run unless `NODE_ENV=development`, `OPSATLAS_SEED_DEMO=true`, the database name includes an allowed development marker (`dev`, `development`, `local`, `test`, or `demo`), and `OPSATLAS_DEMO_SEED_HOST` matches the exact host in `MONGODB_URI`.

**PowerShell:**

```powershell
$env:OPSATLAS_SEED_DEMO = "true"
npm run seed:dev
Remove-Item Env:\OPSATLAS_SEED_DEMO
```

### Demo accounts

These fictional credentials are for isolated development databases only (quick-fill buttons are also available on the login screen):

| Role | Email | Password |
|---|---|---|
| OWNER | `owner@opsatlas-demo.test` | `DemoOwner!2026` |
| EDITOR | `editor@opsatlas-demo.test` | `DemoEditor!2026` |
| VIEWER | `viewer1@opsatlas-demo.test` | `DemoViewer1!2026` |
| VIEWER | `viewer2@opsatlas-demo.test` | `DemoViewer2!2026` |

## Verification and Testing

Run the complete acceptance verification suite:

```bash
npm run verify:acceptance
```

Build the frontend production bundle separately:

```bash
npm run build
```

Phase-specific verification commands:

```bash
npm run verify:foundation
npm run verify:auth
npm run verify:knowledge
npm run verify:handovers
```

Latest verified `npm run verify:acceptance` results:

- **ESLint** (frontend & backend, `--max-warnings=0`): **passed** (0 errors, 0 warnings)
- **Vite production build:** **passed** with split vendor chunks (`react`, `http`, `markdown`, `index`) and 0 warnings
- **Frontend tests** (Vitest + React Testing Library): **10 / 10 passed**
- **Backend tests** (`node:test` + Supertest + `mongodb-memory-server` replica set): **19 / 19 passed** (including `readiness.test.js` covering empty DB state, metric math, review tracking & authorization, overdue action items, pending acknowledgments, query validation, team isolation, and viewer draft exclusion)

### Verification boundaries

- Backend integration tests use disposable in-memory MongoDB replica sets; verify any live MongoDB Atlas deployment separately.
- Frontend component tests use jsdom and mocked API calls; end-to-end live workflows were also exercised via the Chromium walkthrough recording.
- Previously reported npm dependency advisories should be re-scanned with `npm audit` against the active lockfile before any production deployment.

See [`docs/testing.md`](docs/testing.md) for more detail.

## Security and Scope Notes

- Passwords are hashed with bcrypt; session JWTs are stored in HTTP-only cookies with `SameSite=Strict` (`Secure` in production).
- Backend middleware re-loads active membership and enforces `OWNER`/`EDITOR`/`VIEWER` roles, team isolation, and same-team foreign-key checks inside MongoDB transactions.
- Markdown is sanitized before rendering; API returns `503` cleanly when the database is unavailable instead of hanging.
- SSO, direct cloud-provider integrations, real-time collaboration, external notifications, and AI chat are intentionally outside MVP scope.

## Documentation

- [Architecture](docs/architecture.md)
- [Database schema and relationships](docs/database-schema.md)
- [REST API](docs/api.md)
- [Testing guide](docs/testing.md)
- [CodeZero development log](docs/codezero-development-log.md)

## Project Information

- **Project:** OpsAtlas
- **Category:** Full-stack web application / engineering operations
- **Architecture:** JavaScript MERN modular monolith
- **Purpose:** Independent software development technical assessment prototype
- **Repository:** [github.com/DeepakDevkar/OpsAtlas](https://github.com/DeepakDevkar/OpsAtlas)

---

<div align="center">
  <h3>⚡ OpsAtlas</h3>
  <p><strong>Organize Services. Preserve Knowledge. Simplify Handovers.</strong></p>
  <sub>Independent assessment prototype built with the MERN stack.</sub>
</div>
