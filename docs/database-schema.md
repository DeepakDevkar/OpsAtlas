# Database Schema

MongoDB collections are defined with Mongoose models under `backend/src/models`. MongoDB references are ObjectIds; Mongoose does not provide foreign-key constraints, so API transactions and scoped membership checks enforce relationships.

## Collections

| Collection | Important fields and relationships | Indexes / integrity |
|---|---|---|
| `users` | `displayName`, unique normalized `email`, hidden `passwordHash`, `status` | Unique email. Passwords are bcrypt hashes. |
| `teams` | `name`, globally unique `slug`, `createdBy -> User` | Unique slug. |
| `teammemberships` | `teamId -> Team`, `userId -> User`, `role` (`OWNER`, `EDITOR`, `VIEWER`), active status | Unique `{ teamId, userId }`; `{ userId, teamId, status }`. Membership records are the source of team authorization. |
| `services` | `teamId -> Team`, name/slug, description, technologies, lifecycle, `ownerUserIds -> User[]` | Unique `{ teamId, slug }`; `{ teamId, lifecycleStatus, updatedAt }`. Owners must be active team members. |
| `knowledgeitems` | `teamId`, optional `serviceId`, kind, title, Markdown body, tags, status, author, current revision | `{ teamId, status, updatedAt }`, `{ teamId, serviceId, kind }`, text search index. Service references must be team-owned. |
| `knowledgerevisions` | Immutable snapshot of document fields, `knowledgeItemId`, team, version, editor, note | Unique `{ knowledgeItemId, version }`; `{ teamId, knowledgeItemId, createdAt }`. |
| `handovers` | `teamId`, `serviceId`, `fromUserId`, `toUserId`, summary, period, operational notes, lifecycle status, creator | `{ teamId, status, periodStart }`; `{ teamId, fromUserId, toUserId }`. Both participants must be different active members of the owning team. |
| `handoveritems` | `handoverId`, `teamId`, title/details, `ownerUserId`, priority, status, due date, optional `knowledgeItemId` | `{ teamId, handoverId, status, dueAt }`. Assignee and published runbook must belong to the same team. |
| `handoveracknowledgments` | `handoverId`, `teamId`, `userId`, acknowledgment time, optional note | Unique `{ handoverId, userId }`; `{ teamId, acknowledgedAt }`. The API accepts only the authenticated `toUserId`. |
| `auditevents` | Immutable team, actor, action, resource type/ID, metadata, timestamp | `{ teamId, createdAt }`; `{ resourceType, resourceId, createdAt }`. |

## Relationships

```text
User --< TeamMembership >-- Team
Team --< Service
Team --< KnowledgeItem --< KnowledgeRevision
Service --< KnowledgeItem
Team --< Handover >-- Service
Handover -- fromUserId / toUserId --> User
Handover --< HandoverItem >-- optional KnowledgeItem (published runbook)
HandoverItem -- ownerUserId --> active TeamMembership
Handover --0..1 HandoverAcknowledgment --> designated toUserId
Team --< AuditEvent; each event references actor and resource
```

## Lifecycle and isolation

- Handovers transition `draft -> published -> closed`. Acknowledgment is allowed only while published and only for the designated incoming engineer.
- Knowledge documents transition between draft and published; revisions are append-only snapshots.
- Viewer queries do not return drafts. Resource endpoints conceal resources from users outside their team.
- Service deletion is rejected while linked knowledge or handovers exist. Runbook deletion is rejected while linked checklist items exist. Referenced team members cannot be removed, and teams with operational data or audit history cannot be deleted.
- Relationship changes that could race with publication, acknowledgment, deletion, or membership removal are serialized with transactional version updates and revalidation.
