# ⚡ OpsAtlas
### Engineering Knowledge & Operations Handover Platform

**Centralize engineering knowledge. Manage service ownership. Simplify operational handovers.**

OpsAtlas is a full-stack MERN application designed to help engineering and DevOps teams organize technical knowledge, manage application services, maintain operational runbooks, and transfer responsibilities between engineers.

It provides a centralized workspace where teams can manage services, publish versioned technical documentation, track handover activities, and maintain an auditable history of operational changes.

<p align="center">

  ![JavaScript](https://img.shields.io/badge/JavaScript-ES2023-yellow?style=for-the-badge&logo=javascript&logoColor=black)
  ![React](https://img.shields.io/badge/React-18%2B-61DAFB?style=for-the-badge&logo=react&logoColor=black)
  ![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?style=for-the-badge&logo=node.js&logoColor=white)
  ![Express](https://img.shields.io/badge/Express.js-Backend-black?style=for-the-badge&logo=express)
  ![MongoDB](https://img.shields.io/badge/MongoDB-Database-47A248?style=for-the-badge&logo=mongodb&logoColor=white)

</p>

<p align="center">

  ![Vite](https://img.shields.io/badge/Vite-Frontend-646CFF?style=flat-square&logo=vite&logoColor=white)
  ![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-Styling-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
  ![GitHub](https://img.shields.io/badge/GitHub-Version_Control-181717?style=flat-square&logo=github)
  ![License](https://img.shields.io/badge/Project-Assessment%20Prototype-blue?style=flat-square)

</p>

---

## 📸 Application Preview

> Add your actual application screenshots in the `docs/screenshots/` directory and update the image paths below.

### Dashboard

<!-- Replace with your actual dashboard screenshot -->

![OpsAtlas Dashboard](docs/screenshots/dashboard.png)

### Engineering Knowledge & Service Management

![Service Registry](docs/screenshots/service-registry.png)

### Operational Handovers

![Operational Handovers](docs/screenshots/handovers.png)

---

## 🎯 Problem Statement

Engineering teams working with multiple applications, services, and infrastructure environments often struggle to keep technical information organized and accessible.

Important knowledge about service ownership, troubleshooting procedures, operational responsibilities, and ongoing activities can become scattered across different documents and communication channels.

This can create difficulties when:

- Engineers take responsibility for existing services.
- Technical knowledge needs to be shared between team members.
- Operational procedures need to be documented.
- Responsibilities are transferred between outgoing and incoming engineers.
- Teams need to understand previous operational activities.

## 💡 Our Solution

OpsAtlas provides a centralized engineering operations workspace that enables teams to:

- Maintain a structured service registry.
- Organize technical knowledge and runbooks.
- Publish and maintain document revision history.
- Manage engineer-to-engineer handovers.
- Track operational action items.
- Record handover acknowledgments.
- Maintain an auditable history of important activities.

**The primary objective is to improve engineering knowledge accessibility, service ownership, and operational continuity.**

---

# ✨ Key Features

## 1. 🔐 Authentication & Team Management

Secure authentication and team-based access control.

- User registration and login.
- Password hashing using bcrypt.
- JWT-based authentication.
- HTTP-only authentication cookies.
- Protected routes.
- Team creation and membership management.
- Role-based access control.
- Backend-enforced team data isolation.

## 2. 🏢 Service Registry

Maintain a centralized inventory of engineering services.

- Register new services.
- View and update service information.
- Assign service owners.
- Maintain technology information.
- Track service lifecycle status.
- Associate services with operational documentation.
- Search and filter service records.

## 3. 📚 Engineering Knowledge & Runbooks

Organize technical documentation and troubleshooting procedures.

- Create technical knowledge documents.
- Develop operational runbooks.
- Associate documentation with services.
- Save drafts and publish documents.
- Search and browse engineering knowledge.
- Organize documentation using tags and categories.
- Maintain immutable revision history.
- Track document authorship and updates.

## 4. 🔄 Operational Handover Management

Simplify responsibility transfers between engineers.

- Create operational handovers.
- Select outgoing and incoming engineers.
- Associate handovers with services.
- Record transfer summaries and operational notes.
- Create actionable handover checklists.
- Assign responsible engineers and due dates.
- Link relevant runbooks.
- Track handover status.
- Record incoming engineer acknowledgments.

**Acknowledgment is restricted to the designated incoming engineer and validated by the backend.**

## 5. 📋 Handover Action Items

Make operational responsibilities trackable.

- Create action items.
- Add descriptions and priorities.
- Assign responsible team members.
- Set due dates.
- Track progress and completion.
- Link relevant knowledge documents.

## 6. 📝 Audit History

Maintain visibility into important operational activities.

- Track who performed an action.
- Record resource changes.
- Maintain timestamps.
- Record important handover activities.
- View historical operational events.

## 7. 📊 Dashboard

Provide an overview of engineering operations.

- Service information.
- Engineering knowledge records.
- Operational handover information.
- Important activity history.
- Relevant operational status indicators.

---

# 👥 User Roles & Permissions

OpsAtlas supports three team roles.

| Capability | OWNER | EDITOR | VIEWER |
|---|:---:|:---:|:---:|
| View team information | ✅ | ✅ | ✅ |
| View services | ✅ | ✅ | ✅ |
| Create services | ✅ | ✅ | ❌ |
| Edit services | ✅ | ✅ | ❌ |
| Manage knowledge | ✅ | ✅ | ❌ |
| Publish runbooks | ✅ | ✅ | ❌ |
| Create handovers | ✅ | ✅ | ❌ |
| Manage handover items | ✅ | ✅ | ❌ |
| Acknowledge assigned handovers | ✅* | ✅* | ✅* |
| Manage team membership | ✅ | ❌ | ❌ |
| Change team roles | ✅ | ❌ | ❌ |
| View administrative audit history | ✅ | ❌ | ❌ |

*Acknowledgment is permitted only when the authenticated user is the designated incoming engineer.*

All permissions are checked by the backend, not just by frontend controls.

---

# 🛠️ Technology Stack

OpsAtlas is developed using the MERN stack.

| Layer | Technologies |
|---|---|
| Frontend | React.js, Vite, JavaScript |
| Styling | Tailwind CSS |
| Routing | React Router |
| API Integration | Axios |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas |
| ODM | Mongoose |
| Authentication | JWT, bcrypt |
| Security | Helmet, CORS, request validation, rate limiting |
| Testing | Vitest, Supertest, React Testing Library |
| Version Control | Git, GitHub |
| AI Development | CodeZero, GitHub Copilot |

---

# 🏗️ Application Architecture

OpsAtlas follows a modular monolithic architecture with separate frontend and backend workspaces.

```text
                 ┌─────────────────────────┐
                 │       OPSATLAS          │
                 │     React Frontend      │
                 └────────────┬────────────┘
                              │
                         Axios / REST
                              │
                 ┌────────────▼────────────┐
                 │    Express.js API       │
                 │                         │
                 │ Authentication          │
                 │ Authorization           │
                 │ Validation              │
                 │ Controllers             │
                 │ Business Services       │
                 └────────────┬────────────┘
                              │
                         Mongoose
                              │
                 ┌────────────▼────────────┐
                 │       MongoDB            │
                 │                         │
                 │ Users                   │
                 │ Teams                   │
                 │ Services                │
                 │ Knowledge Items         │
                 │ Knowledge Revisions     │
                 │ Handovers               │
                 │ Handover Items          │
                 │ Acknowledgments         │
                 │ Audit Events            │
                 └─────────────────────────┘
```

## 📂 Project Structure

```text
OpsAtlas/
│
├── frontend/
│   ├── public/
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
│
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
│
├── docs/
│   ├── screenshots/
│   ├── architecture.md
│   ├── database-schema.md
│   ├── api.md
│   ├── testing.md
│   └── codezero-development-log.md
│
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
└── README.md
```

---

# 🗄️ Database Design

OpsAtlas uses MongoDB with Mongoose for document modeling and database operations.

| Collection | Purpose |
|---|---|
| `users` | User accounts and authentication information |
| `teams` | Team workspaces |
| `teamMemberships` | User roles and team membership |
| `services` | Engineering service information |
| `knowledgeItems` | Technical documents and runbooks |
| `knowledgeRevisions` | Immutable document revision history |
| `handovers` | Operational responsibility transfers |
| `handoverItems` | Handover action items |
| `handoverAcknowledgments` | Incoming engineer acknowledgments |
| `auditEvents` | Operational audit history |

### Important Relationships

```text
Team
 ├── Team Memberships
 ├── Services
 │    └── Knowledge Items
 │         └── Knowledge Revisions
 │
 ├── Handovers
 │    ├── Outgoing Engineer
 │    ├── Incoming Engineer
 │    ├── Handover Items
 │    └── Acknowledgments
 │
 └── Audit Events
```

Detailed database documentation:

[📖 Database Schema](docs/database-schema.md)

---

# 🚀 Getting Started

Follow these instructions to run OpsAtlas locally.

## Prerequisites

Install the following:

- [Node.js 20 or newer](https://nodejs.org/)
- [npm](https://www.npmjs.com/)
- [MongoDB Atlas](https://www.mongodb.com/atlas) or a local MongoDB replica set
- [Git](https://git-scm.com/)

## 1. Clone the Repository

```bash
git clone https://github.com/DeepakDevkar/OpsAtlas.git

cd OpsAtlas
```

## 2. Install Dependencies

```bash
npm install
```

## 3. Configure Environment Variables

Create your `.env` file from the example:

**PowerShell:**

```powershell
Copy-Item .env.example .env
```

Configure the following required values using the variable names defined in `.env.example`:

| Variable | Description |
|---|---|
| `MONGODB_URI` | Development MongoDB connection URI |
| `JWT_SECRET` | Private random secret of at least 32 characters |

Use a development-only database. Its database name must include a supported development marker such as `dev`, `local`, `test`, or `demo`.

Never commit `.env` or expose database credentials.

## 4. Start the Application

```bash
npm run dev
```

The application runs at:

| Component | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:5000 |
| Health Check | http://localhost:5000/api/health |

Open the frontend URL in your browser to access OpsAtlas.

---

# 🧪 Demo Environment

OpsAtlas provides fictional development data to demonstrate its features.

**Important:** Demo accounts must only be used in an isolated development environment.

## Demo Accounts

| Role | Email | Password |
|---|---|---|
| OWNER | `owner@opsatlas-demo.test` | `DemoOwner!2026` |
| EDITOR | `editor@opsatlas-demo.test` | `DemoEditor!2026` |
| VIEWER | `viewer1@opsatlas-demo.test` | `DemoViewer1!2026` |
| VIEWER | `viewer2@opsatlas-demo.test` | `DemoViewer2!2026` |

These are fictional assessment credentials, not production accounts.

## Seed Demo Data

The seed script is intentionally restricted.

It requires:

- `NODE_ENV=development`.
- `OPSATLAS_SEED_DEMO=true`.
- A development-marked database name.
- An exact match between `OPSATLAS_DEMO_SEED_HOST` and the MongoDB URI host.

Configure the exact development host in `.env`.

**PowerShell:**

```powershell
$env:OPSATLAS_SEED_DEMO = "true"

npm run seed:dev

Remove-Item Env:\OPSATLAS_SEED_DEMO
```

The seed process:

- Creates fictional Northstar Engineering data.
- Is idempotent and safe to rerun under its documented restrictions.
- Marks records created by the seed.
- Refuses to overwrite unrelated records.
- Refuses production execution.

Never allowlist a production database host.

---

# 🔌 API Documentation

OpsAtlas exposes REST APIs under:

```text
/api/v1
```

Main API modules include:

| Module | Functionality |
|---|---|
| Authentication | Registration, login, logout and session management |
| Teams | Team workspace and membership management |
| Services | Service registration and management |
| Knowledge | Runbook creation, editing and publishing |
| Revisions | Technical document history |
| Handovers | Operational responsibility transfers |
| Handover Items | Action item management |
| Acknowledgments | Incoming engineer confirmation |
| Audit | Operational activity history |
| Dashboard | Team operational overview |

For complete routes, methods, request examples and response details:

[📖 REST API Documentation](docs/api.md)

---

# 🔐 Security Practices

Security is an important part of the OpsAtlas implementation.

The application includes:

- bcrypt password hashing.
- JWT-based authentication.
- HTTP-only cookies.
- Protected application routes.
- Backend role-based authorization.
- Team-scoped data access validation.
- Request validation.
- Secure error handling.
- Helmet security headers.
- CORS configuration.
- Authentication rate limiting.
- Safe audit metadata.
- Markdown sanitization.
- Development-only seed safeguards.

Cloud provider credentials and real customer production secrets are not stored in OpsAtlas.

---

# ✅ Testing & Quality Assurance

OpsAtlas includes automated backend and frontend tests.

## Run Complete Acceptance Tests

```bash
npm run verify:acceptance
```

## Run Production Build

```bash
npm run build
```

## Phase-Specific Verification

```bash
npm run verify:foundation

npm run verify:auth

npm run verify:knowledge

npm run verify:handovers

npm run verify:acceptance
```

Testing covers:

- Authentication and session management.
- Role-based access control.
- Cross-team data isolation.
- Service CRUD operations.
- Runbook publishing and search.
- Knowledge revision history.
- Handover creation and lifecycle.
- Incoming engineer acknowledgment.
- Audit event generation.
- Frontend interactions and validation.

**Testing note:** Automated checks include frontend tests using jsdom and mocked API transport, and backend tests using an isolated in-memory MongoDB replica set. They do not by themselves establish successful live Atlas deployment or full real-browser end-to-end testing.

For detailed testing instructions:

[📖 Testing Documentation](docs/testing.md)

---

# 🤖 AI-Assisted Development – CodeZero

OpsAtlas was developed with CodeZero, the AI development extension specified in the technical assessment.

CodeZero was used as part of the software development workflow for:

1. Repository analysis and application architecture planning.
2. Backend API and authentication implementation assistance.
3. MongoDB schema and database integration assistance.
4. Frontend component development and integration.
5. Debugging, testing and code quality improvements.

Development changes were independently reviewed and verified through application testing and implementation checks.

The CodeZero development log documents the actual prompts, assistance received, independent verification and final outcomes.

[📖 CodeZero Development Log](docs/codezero-development-log.md)

---

# 🎥 Application Demonstration

A demonstration video and application screenshots will be added here.

**Video:** [OpsAtlas Project Demonstration – MP4](#)

The demonstration covers:

1. Dashboard and team workspace.
2. Service Registry.
3. Engineering Knowledge and Runbooks.
4. Operational Handovers.
5. Incoming Engineer Acknowledgment.
6. Audit History.

---

# ⚙️ Development Scope & Limitations

OpsAtlas is a fictional engineering-operations assessment prototype.

The current MVP focuses on service ownership, technical knowledge and operational handover workflows.

The following capabilities are outside the current scope:

- Enterprise SSO.
- Direct AWS, Azure and GCP account integrations.
- Real-time collaboration.
- Advanced observability integrations.
- External notification services.
- AI-powered troubleshooting chatbot.
- Production infrastructure automation.

These capabilities may be considered in future development.

---

# 🗺️ Future Enhancements

Potential future improvements include:

- Advanced service dependency visualization.
- Runbook review reminders.
- PDF handover report exports.
- Enhanced dashboard analytics.
- Search improvements.
- Optional AI-assisted runbook summaries.
- External engineering tool integrations.

---

# 👨‍💻 Project Information

**Project:** OpsAtlas  
**Category:** Full-Stack Web Application / Engineering Operations  
**Architecture:** MERN Modular Monolith  
**Development:** JavaScript  
**Purpose:** Software Developer Intern Technical Assessment

**GitHub Repository:**

[https://github.com/DeepakDevkar/OpsAtlas](https://github.com/DeepakDevkar/OpsAtlas)

---

<p align="center">

  **Built to make engineering knowledge accessible and operational handovers reliable.**

  ### ⚡ OpsAtlas

  *Centralize Knowledge. Simplify Operations. Maintain Continuity.*

</p>
