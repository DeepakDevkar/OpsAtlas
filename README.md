<div align="center">
  <h1>⚡ OpsAtlas</h1>
  <h3>Engineering Knowledge &amp; Operations Handover Platform</h3>
  <p><strong>Centralize engineering knowledge. Make service ownership visible. Make operational handovers accountable.</strong></p>
  <p>
    <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-MERN-yellow?logo=javascript&logoColor=black">
    <img alt="React" src="https://img.shields.io/badge/React-Vite-61DAFB?logo=react&logoColor=black">
    <img alt="Node.js" src="https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js&logoColor=white">
    <img alt="Express" src="https://img.shields.io/badge/Express-REST%20API-000000?logo=express">
    <img alt="MongoDB" src="https://img.shields.io/badge/MongoDB-Mongoose-47A248?logo=mongodb&logoColor=white">
  </p>
  <p>
    <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind_CSS-UI-06B6D4?logo=tailwindcss&logoColor=white">
    <img alt="Testing" src="https://img.shields.io/badge/Tests-Vitest%20%7C%20Supertest-6E9F18">
    <img alt="Architecture" src="https://img.shields.io/badge/Architecture-Modular%20Monolith-5965F2">
    <img alt="Assessment" src="https://img.shields.io/badge/Project-Technical%20Assessment-blue">
  </p>
  <p>
    <a href="docs/demo/OpsAtlas2.mp4"><strong>▶ Watch the application demonstration</strong></a>
    &nbsp;·&nbsp;
    <a href="docs/architecture.md">Architecture</a>
    &nbsp;·&nbsp;
    <a href="docs/api.md">API documentation</a>
  </p>
</div>

---

## Overview

OpsAtlas is a fictional engineering knowledge and operations handover platform built as a JavaScript MERN modular monolith. It provides a shared workspace for teams to register engineering services, document operational procedures, maintain versioned runbooks, and transfer responsibilities between outgoing and incoming engineers.

The project focuses on three operational needs:

- **Knowledge continuity:** technical guidance and runbooks remain organized, searchable, and versioned.
- **Service ownership:** teams can see which services exist and who is responsible for them.
- **Accountable handovers:** responsibility transfers include actionable checklist items and an acknowledgment from the designated incoming engineer.

OpsAtlas is an independent assessment prototype. It is not an official Frigga Cloud product and does not connect to Frigga's internal systems or customer infrastructure.

## Application Screenshots

The screenshots below are still frames extracted from the supplied `OpsAtlas2.mp4` demonstration recording. They show the application UI using fictional Northstar Engineering demo data. The lower video-caption strip has been trimmed from the stills to keep the interface clear.

### Sign-in and product introduction

![OpsAtlas login and product introduction](docs/screenshots/01-login-and-introduction.jpg)

### Team workspace and role management

![OpsAtlas team workspace](docs/screenshots/02-team-workspace.jpg)

### Operational readiness dashboard

![OpsAtlas operational readiness dashboard](docs/screenshots/03-operational-readiness-dashboard.jpg)

The dashboard brings together service counts, published documentation, runbooks requiring review, pending acknowledgments, service ownership coverage, documentation coverage, and service lifecycle information.

### Service registry

![OpsAtlas service registry](docs/screenshots/04-service-registry.jpg)

### Runbook editor with Markdown preview

![OpsAtlas runbook editor and live preview](docs/screenshots/05-runbook-editor-live-preview.jpg)

### Published runbook and revision history

![OpsAtlas published runbook](docs/screenshots/06-published-runbook-and-revisions.jpg)

### Operational handover checklist

![OpsAtlas handover checklist](docs/screenshots/07-handover-checklist.jpg)

### Audit activity

![OpsAtlas audit activity](docs/screenshots/08-audit-activity.jpg)

### Recently updated knowledge and handovers

![OpsAtlas recent knowledge and handovers](docs/screenshots/09-recent-handovers-and-knowledge.jpg)

## Demonstration Video

The included demonstration recording is approximately 3 minutes and 4 seconds long, in 1280 × 720 landscape format.

**[▶ Watch OpsAtlas2.mp4](docs/demo/OpsAtlas2.mp4)**

The recording presents the product introduction, team workspace, operational readiness dashboard, service registry, runbook authoring and published knowledge, handover checklist, and audit activity. The current recording does not show a complete recipient sign-in and acknowledgment click-through; recipient-only acknowledgment is part of the implemented workflow and automated backend verification described below.

## Core Features

### 1. Authentication and team workspace

- User registration and sign-in.
- Password hashing with bcrypt.
- JWT-based authentication using HTTP-only cookies.
- Team creation and membership management.
- Team-scoped authorization enforced by the backend.
- Three roles: `OWNER`, `EDITOR`, and `VIEWER`.

### 2. Service registry

- Register, view, update, and manage engineering services.
- Store descriptions, technology information, lifecycle status, and service owners.
- Associate operational knowledge with relevant services.
- Search and filter service records.

### 3. Engineering knowledge and runbooks

- Create technical knowledge items and operational runbooks.
- Support draft and published documents.
- Author content using Markdown with a preview workflow.
- Associate knowledge with a service.
- Search and browse documentation.
- Preserve document revision history.
- Track review state and review information where supported by the application.

### 4. Operational handovers

- Create handovers for a team or service.
- Identify the outgoing engineer (`fromUserId`) and incoming engineer (`toUserId`).
- Validate that both participants are active members of the same authorized team.
- Add checklist/action items, owners, priorities, due dates, and linked runbooks.
- Track draft, published, and closed handover states.
- Restrict acknowledgment to the designated incoming engineer.
- Record acknowledgment and the corresponding audit event.

### 5. Audit activity

- Record important operational actions and resource changes.
- Associate events with the team and acting user.
- Maintain a queryable activity history.
- Avoid storing passwords, tokens, or credential values in audit metadata.

### 6. Operational readiness dashboard

- Summarize service and documentation counts.
- Show service ownership and documentation coverage.
- Highlight runbooks requiring review.
- Show handover and acknowledgment status.
- Monitor handover checklist progress and operational attention items.

## Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| Frontend | React, Vite, JavaScript | Browser application and UI |
| Styling | Tailwind CSS | Responsive interface styling |
| Routing | React Router | Client-side navigation |
| API client | Axios | Frontend-to-backend HTTP requests |
| Backend | Node.js, Express.js | REST API and application logic |
| Database | MongoDB | Persistent application data |
| ODM | Mongoose | MongoDB schemas, references, and validation |
| Authentication | JWT, bcrypt | Authentication and password hashing |
| Security middleware | Helmet, CORS, rate limiting, validation | API hardening and request checks |
| Testing | Vitest, Supertest, React Testing Library | Frontend and backend verification |
| AI-assisted development | CodeZero, GitHub Copilot | Planning and development assistance |
| Version control | Git, GitHub | Source control and submission |

## Architecture

OpsAtlas uses a modular monolith with two workspaces in one repository: a React frontend and an Express backend. The frontend communicates with the backend through JSON REST APIs. The backend validates requests, authenticates users, enforces team membership and role permissions, and uses Mongoose to access MongoDB.

```mermaid
flowchart TD
    U[Team member in browser] --> W[React + Vite frontend]
    W -->|Axios / JSON REST| A[Express API]
    A --> M[Authentication and authorization middleware]
    M --> C[Controllers and domain services]
    C --> V[Request validation and business rules]
    V --> D[Mongoose models]
    D --> DB[(MongoDB)]
    C --> AU[Audit event recording]
    AU --> DB
```

### Repository structure

```text
OpsAtlas/
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── teams/
│   │   │   ├── services/
│   │   │   ├── knowledge/
│   │   │   └── handovers/
│   │   ├── components/
│   │   └── lib/
│   └── package.json
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── controllers/
│   │   ├── services/
│   │   ├── validators/
│   │   ├── features/
│   │   └── utils/
│   ├── scripts/
│   │   └── seed.js
│   └── package.json
├── docs/
│   ├── screenshots/
│   ├── demo/
│   ├── architecture.md
│   ├── database-schema.md
│   ├── api.md
│   ├── testing.md
│   └── codezero-development-log.md
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## Data Model

The application uses the following MongoDB collections:

| Collection | Responsibility |
|---|---|
| `users` | User identity and authentication data |
| `teams` | Team workspaces |
| `teamMemberships` | User-to-team membership and role |
| `services` | Engineering service records and owners |
| `knowledgeItems` | Runbooks and other engineering documents |
| `knowledgeRevisions` | Immutable knowledge revision snapshots |
| `handovers` | Operational responsibility transfers |
| `handoverItems` | Checklist and actionable handover work |
| `handoverAcknowledgments` | Incoming engineer acknowledgment records |
| `auditEvents` | Operational and security-relevant activity history |

All resource access must be validated against the authenticated user's active team membership. The backend must also validate parent-child relationships to prevent cross-team references.

## Roles and Permissions

| Capability | OWNER | EDITOR | VIEWER |
|---|:---:|:---:|:---:|
| View team resources | ✓ | ✓ | ✓ |
| Manage team membership and roles | ✓ | — | — |
| Create and update services | ✓ | ✓ | — |
| Create and update knowledge/runbooks | ✓ | ✓ | — |
| Publish knowledge | ✓ | ✓ | — |
| Create and manage handovers | ✓ | ✓ | — |
| View published handovers | ✓ | ✓ | ✓ |
| Acknowledge a handover when designated as its incoming engineer | ✓* | ✓* | ✓* |
| View administrative audit history | ✓ | — | — |

`*` Acknowledgment is permitted only when the authenticated user matches the handover's designated `toUserId`. Backend authorization is authoritative; hiding a button in the frontend is not sufficient security.

## Getting Started

### Prerequisites

- Node.js 20 or newer.
- npm.
- MongoDB Atlas or a local MongoDB replica set for development.
- Git.

The automated backend integration tests use an in-memory MongoDB replica set. A live Atlas deployment must be configured and verified separately.

### 1. Clone the repository

```bash
git clone https://github.com/DeepakDevkar/OpsAtlas.git
cd OpsAtlas
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create the local environment file from the example.

**PowerShell:**

```powershell
Copy-Item .env.example .env
```

Set at least:

| Variable | Description |
|---|---|
| `MONGODB_URI` | Connection string for an isolated development database |
| `JWT_SECRET` | Private random secret of at least 32 characters |

Follow `.env.example` and `docs/testing.md` for any additional variables required by the current checkout. Use a database name containing a development marker such as `dev`, `development`, `local`, `test`, or `demo`.

**Never commit `.env`, database credentials, JWT secrets, or production configuration.**

### 4. Start the application

```bash
npm run dev
```

| Component | Local URL |
|---|---|
| React frontend | `http://localhost:5173` |
| Express API | `http://localhost:5000` |
| Health check | `http://localhost:5000/api/health` |

Open the frontend URL in your browser.

## Fictional Development Demo Data

The project includes a development-only seed script that creates fictional Northstar Engineering records. Run it only against a dedicated development database.

The seed script requires all of the following safeguards:

- `NODE_ENV=development`.
- `OPSATLAS_SEED_DEMO=true` for the seed command.
- The MongoDB database name contains an allowed development marker (`dev`, `development`, `local`, `test`, or `demo`).
- `OPSATLAS_DEMO_SEED_HOST` exactly matches the host in `MONGODB_URI`.
- The target is not a production database.

Set `OPSATLAS_DEMO_SEED_HOST` in `.env` to the exact development host. For a local MongoDB instance, this may be `127.0.0.1`; for Atlas, use the exact hostname from the development URI.

**PowerShell:**

```powershell
$env:OPSATLAS_SEED_DEMO = "true"
npm run seed:dev
Remove-Item Env:\OPSATLAS_SEED_DEMO
```

The seed script is designed to be idempotent, marks its own records, refuses to overwrite unrelated records, and refuses production execution. Never allowlist a production host.

### Demo accounts

These are fictional assessment credentials for an isolated local development database only.

| Role | Email | Password |
|---|---|---|
| OWNER | `owner@opsatlas-demo.test` | `DemoOwner!2026` |
| EDITOR | `editor@opsatlas-demo.test` | `DemoEditor!2026` |
| VIEWER | `viewer1@opsatlas-demo.test` | `DemoViewer1!2026` |
| VIEWER | `viewer2@opsatlas-demo.test` | `DemoViewer2!2026` |

Do not use these accounts on a shared or production environment. Remove or rotate seeded accounts before exposing any shared deployment.

## Verification and Testing

Run the full acceptance verification:

```bash
npm run verify:acceptance
```

Build the frontend production bundle:

```bash
npm run build
```

Phase-specific verification commands:

```bash
npm run verify:foundation
npm run verify:auth
npm run verify:knowledge
npm run verify:handovers
npm run verify:acceptance
```

The latest reported Phase 5 verification run passed linting, the production build, 8 frontend tests, and 17 backend tests. It also passed the separate build and `git diff --check` commands. Test results should be rerun against the exact commit being submitted.

### Test coverage and verification boundaries

- Backend workflow and API checks use a disposable in-memory MongoDB replica set.
- Frontend interaction tests use jsdom and mocked API transport; they are not full browser automation tests.
- The reported automated tests do not establish a successful live MongoDB Atlas connection. Configure and verify a separate development Atlas database before relying on that environment.
- The demo seed script has development-target safeguards and should be tested only against disposable development data.

See [`docs/testing.md`](docs/testing.md) for detailed instructions.

## Security and Known Limitations

- Team access and role checks are enforced on the backend; frontend visibility is not treated as an authorization boundary.
- Passwords are hashed; authentication credentials are carried using HTTP-only cookies.
- Markdown is sanitized before rendering.
- Cloud provider credentials and real customer production data are not part of the demo dataset.
- SSO, direct cloud-provider integrations, real-time collaboration, external notifications, and an AI troubleshooting assistant are outside the current MVP scope.
- The previous build reported a Vite advisory warning that the main JavaScript bundle exceeded the 500 kB advisory threshold. This is a performance optimization opportunity, not by itself a build failure.
- A previous dependency installation reported 9 npm advisories (3 moderate and 6 critical). Re-run `npm audit` against the current lockfile and resolve or document all findings before deploying or presenting the project as production-ready. Do not assume this earlier audit status has changed without a new scan.

## AI-Assisted Development — CodeZero

CodeZero was the AI development tool required by the technical assessment. It was used during repository analysis, architecture planning, implementation assistance, debugging, and testing workflows, alongside independent code review and verification.

The project includes [`docs/codezero-development-log.md`](docs/codezero-development-log.md). That log should record 3–5 actual development activities, the prompts used, how the suggestions were checked, and the final outcome. Only document work that was genuinely performed and verified.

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
