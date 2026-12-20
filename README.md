# OpsAtlas

OpsAtlas is a fictional engineering knowledge and operations handover platform. It is a JavaScript MERN modular monolith with separate React and Express workspaces. Team data is isolated by backend authorization; demo records contain no customer or production information.

## Requirements

- Node.js 20 or newer and npm.
- MongoDB Atlas or a local MongoDB replica set for development. The integration tests use an in-memory replica set.

## Local setup

1. Install workspace dependencies:

   ```sh
   npm install
   ```

2. Copy `.env.example` to `.env`. Set `MONGODB_URI` to a development-only database named with a `dev`, `local`, `test`, or `demo` marker, and replace `JWT_SECRET` with a private random value of at least 32 characters. Do not commit `.env`.

   PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

3. Start the frontend and API:

   ```sh
   npm run dev
   ```

   The frontend is at `http://localhost:5173`, the API at `http://localhost:5000`, and the health endpoint at `http://localhost:5000/api/health`.

## Fictional demo accounts

Seed only an isolated development database. The script refuses to run unless `NODE_ENV=development`, `OPSATLAS_SEED_DEMO=true`, the MongoDB database name contains `dev`, `development`, `local`, `test`, or `demo`, and `OPSATLAS_DEMO_SEED_HOST` exactly matches the host in `MONGODB_URI`. Use a dedicated development Atlas cluster or a local MongoDB host; never allowlist a production cluster.

PowerShell (after configuring the development `.env`):

```powershell
$env:OPSATLAS_SEED_DEMO = "true"
npm run seed:dev
Remove-Item Env:\OPSATLAS_SEED_DEMO
```

Set `OPSATLAS_DEMO_SEED_HOST` in `.env` to the exact development host (for local MongoDB, for example, `127.0.0.1`). The script is idempotent, marks its own records, refuses to overwrite unrelated records, and can be rerun. It creates fictional Northstar Engineering data only.

| Role | Email | Password |
|---|---|---|
| OWNER | `owner@opsatlas-demo.test` | `DemoOwner!2026` |
| EDITOR | `editor@opsatlas-demo.test` | `DemoEditor!2026` |
| VIEWER | `viewer1@opsatlas-demo.test` | `DemoViewer1!2026` |
| VIEWER | `viewer2@opsatlas-demo.test` | `DemoViewer2!2026` |

These are public assessment credentials for development only. Change or remove the seeded accounts before using any shared environment. Never use these credentials in production.

## Verification

Run the complete acceptance checks:

```sh
npm run verify:acceptance
```

Build the frontend production bundle separately:

```sh
npm run build
```

Phase-specific checks are also available: `npm run verify:foundation`, `npm run verify:auth`, `npm run verify:knowledge`, and `npm run verify:handovers`. Detailed setup and test notes are in [`docs/testing.md`](docs/testing.md).

## Architecture and API

- [Architecture](docs/architecture.md)
- [Database schema and relationships](docs/database-schema.md)
- [REST API](docs/api.md)
- [CodeZero development log](docs/codezero-development-log.md)
