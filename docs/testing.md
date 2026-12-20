# Testing and Acceptance

## Full acceptance

```sh
npm run verify:acceptance
```

This runs frontend/backend lint, the Vite production build, frontend interaction tests, and all backend tests, including a complete API acceptance workflow.

```sh
npm run build
```

The separate production-build command is useful for assessment submission and release checks.

## Focused backend checks

- `npm run verify:foundation`: basic health endpoint and foundation.
- `npm run verify:auth`: registration, login/logout cookie, invalid password, roles, and cross-team authorization.
- `npm run verify:knowledge`: service CRUD, team-owned service owners, knowledge CRUD/search, revisions, dashboard counts, and cross-team visibility.
- `npm run verify:handovers`: team-scoped participants/assignees, draft/publication, stale relationship rejection, action items, incoming-only and duplicate acknowledgment, audit history, and resource deletion guards.

Backend tests use `node:test`, Supertest, and `mongodb-memory-server` replica sets. They do not connect to Atlas or customer systems. Tests seed only fictional data in disposable in-memory databases.

## Frontend checks

The frontend suite uses Vitest, jsdom, and React Testing Library to exercise login and workspace navigation, service registration, runbook publication, handover creation and acknowledgment UI, role-gated controls, loading/error feedback, and responsive layout classes. Its API transport is mocked; backend integration tests exercise the real Express APIs and MongoDB models.

The backend acceptance test runs the complete login-to-audit workflow against a disposable in-memory MongoDB replica set: create a team and service, publish and search a runbook as another member, create and publish a handover with outgoing/incoming engineers, reject outgoing-engineer acknowledgment, accept the designated incoming engineer, and verify audit records.

These checks do not use a real Atlas database or browser automation. The production build and backend integration checks remain required.

## Demo seeding

The demo seed guard is tested for production refusal, explicit opt-in, exact host allowlisting, database-name isolation, and valid development setup. The seed integration test verifies repeat-run behavior against an in-memory replica set. To seed an actual development database, use the protected command in the README and never set `OPSATLAS_SEED_DEMO=true` in production.
