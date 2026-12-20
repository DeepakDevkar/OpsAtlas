# REST API

The JSON API is rooted at `/api`. Authentication uses credentialed HTTP-only cookies; browser requests use the shared Axios client with `withCredentials: true`. Protected endpoints return safe JSON errors with an `error.status` and `error.message`.

Unless noted, team routes require an active membership. `OWNER` can perform all listed operations; `EDITOR` can create/update operational resources; `VIEWER` can read published resources and acknowledge only as the designated incoming engineer.

## Authentication and teams

| Method and path | Access | Purpose |
|---|---|---|
| `POST /api/auth/register` | Public | Register an account; creates no team. |
| `POST /api/auth/login` | Public, rate-limited | Authenticate and set the HTTP-only session cookie. |
| `POST /api/auth/logout` | Public | Clear the session cookie. |
| `GET /api/auth/me` | Authenticated | Return the current session user. |
| `GET /api/teams` | Authenticated | List the caller's active teams and roles. |
| `POST /api/teams` | Authenticated | Create a team; creator becomes OWNER. |
| `GET /api/teams/:teamId/members` | Team member | List active members. |
| `POST /api/teams/:teamId/members` | OWNER | Add an existing account with EDITOR or VIEWER role. |
| `PATCH /api/teams/:teamId/members/:membershipId` | OWNER | Change member role. |
| `DELETE /api/teams/:teamId/members/:membershipId` | OWNER | Remove an unreferenced member. |
| `PATCH /api/teams/:teamId` | OWNER | Rename a team. |
| `DELETE /api/teams/:teamId` | OWNER | Delete an empty team; teams with resources or audit events return `409`. |

## Dashboard and services

| Method and path | Access | Purpose |
|---|---|---|
| `GET /api/teams/:teamId/dashboard` | Team member | Service/runbook/draft totals and recently updated visible knowledge. |
| `GET /api/teams/:teamId/services` | Team member | Search, filter, and paginate team services. |
| `POST /api/teams/:teamId/services` | OWNER, EDITOR | Create a service. |
| `GET /api/services/:serviceId` | Team member | Read service details. |
| `PATCH /api/services/:serviceId` | OWNER, EDITOR | Update service fields and team-validated owners. |
| `DELETE /api/services/:serviceId` | OWNER, EDITOR | Delete an unreferenced service. |

Service listing accepts `q`, `lifecycleStatus`, `page`, and `limit`.

## Knowledge and revisions

| Method and path | Access | Purpose |
|---|---|---|
| `GET /api/teams/:teamId/knowledge` | Team member | List/filter documents; viewers see published items only. |
| `POST /api/teams/:teamId/knowledge` | OWNER, EDITOR | Create a draft knowledge item or runbook. |
| `GET /api/teams/:teamId/search` | Team member | Search published knowledge. |
| `GET /api/knowledge/:knowledgeId` | Team member | Read a document; viewers cannot read drafts. |
| `PATCH /api/knowledge/:knowledgeId` | OWNER, EDITOR | Edit a document and append an immutable revision. |
| `POST /api/knowledge/:knowledgeId/publish` | OWNER, EDITOR | Publish and record a revision. |
| `GET /api/knowledge/:knowledgeId/revisions` | Team member | List revision history; viewers see only published documents. |
| `DELETE /api/knowledge/:knowledgeId` | OWNER, EDITOR | Delete an unlinked document and its revisions. |

List/search routes accept `q`, `kind`, `status`, `serviceId`, `page`, and `limit` where applicable. Pagination uses positive integer values, default page `1`/limit `10`, maximum limit `50`.

## Handovers and audit

| Method and path | Access | Purpose |
|---|---|---|
| `GET /api/teams/:teamId/handovers` | Team member | List published/closed handovers for viewers; editors/owners may also filter drafts. |
| `POST /api/teams/:teamId/handovers` | OWNER, EDITOR | Create a draft with service, outgoing and incoming user IDs, period, notes, and summary. |
| `GET /api/handovers/:handoverId` | Team member | Read a visible handover. |
| `PATCH /api/handovers/:handoverId` | OWNER, EDITOR | Edit a draft. |
| `POST /api/handovers/:handoverId/publish` | OWNER, EDITOR | Revalidate participant, service, assignee, and runbook relationships, then publish. |
| `POST /api/handovers/:handoverId/close` | OWNER, EDITOR | Close a published handover. |
| `GET /api/handovers/:handoverId/items` | Team member | List checklist items. |
| `POST /api/handovers/:handoverId/items` | OWNER, EDITOR | Add an item with team member owner and optional published runbook. |
| `PATCH /api/handover-items/:itemId` | OWNER, EDITOR | Update checklist fields and status. |
| `GET /api/handovers/:handoverId/acknowledgments` | Team member | Read acknowledgment records. |
| `POST /api/handovers/:handoverId/acknowledgments` | Authenticated team member | Acknowledge only if the caller is the designated `toUserId`. Actor identity is taken from the session; duplicate acknowledgment returns `409`. |
| `GET /api/teams/:teamId/audit-events` | OWNER | Read audit history; optionally filter by `handoverId`. |

`GET /api/health` reports API and current MongoDB connection state. The API validates all submitted IDs and verifies team ownership server-side; frontend validation is only for usability.
