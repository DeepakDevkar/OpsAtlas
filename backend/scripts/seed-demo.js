import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { getEnv } from '../src/config/env.js';
import { AuditEvent } from '../src/models/AuditEvent.js';
import { Handover } from '../src/models/Handover.js';
import { HandoverAcknowledgment } from '../src/models/HandoverAcknowledgment.js';
import { HandoverItem } from '../src/models/HandoverItem.js';
import { KnowledgeItem } from '../src/models/KnowledgeItem.js';
import { KnowledgeRevision } from '../src/models/KnowledgeRevision.js';
import { Service } from '../src/models/Service.js';
import { Team } from '../src/models/Team.js';
import { TeamMembership } from '../src/models/TeamMembership.js';
import { User } from '../src/models/User.js';

const IDS = {
  users: {
    owner: '660000000000000000000001',
    editor: '660000000000000000000002',
    viewerOne: '660000000000000000000003',
    viewerTwo: '660000000000000000000004',
  },
  memberships: {
    owner: '660000000000000000000011',
    editor: '660000000000000000000012',
    viewerOne: '660000000000000000000013',
    viewerTwo: '660000000000000000000014',
  },
  team: '660000000000000000000010',
  services: {
    billing: '660000000000000000000020',
    eventStream: '660000000000000000000021',
  },
  knowledge: {
    billing: '660000000000000000000030',
    eventStream: '660000000000000000000031',
  },
  revisions: {
    billingOne: '660000000000000000000080',
    billingTwo: '660000000000000000000081',
    eventStreamOne: '660000000000000000000082',
    eventStreamTwo: '660000000000000000000083',
  },
  handovers: {
    current: '660000000000000000000040',
    completed: '660000000000000000000041',
  },
  items: {
    current: '660000000000000000000050',
    completed: '660000000000000000000051',
  },
  acknowledgments: {
    completed: '660000000000000000000060',
  },
  audit: {
    currentCreated: '660000000000000000000070',
    currentPublished: '660000000000000000000071',
    currentItem: '660000000000000000000072',
    completedCreated: '660000000000000000000073',
    completedPublished: '660000000000000000000074',
    completedItem: '660000000000000000000075',
    completedAcknowledged: '660000000000000000000076',
    completedClosed: '660000000000000000000077',
  },
};

const DEMO_ACCOUNTS = [
  {
    key: 'owner',
    id: IDS.users.owner,
    displayName: 'Alex Morgan',
    email: 'owner@opsatlas-demo.test',
    password: 'DemoOwner!2026',
    role: 'OWNER',
    membershipId: IDS.memberships.owner,
  },
  {
    key: 'editor',
    id: IDS.users.editor,
    displayName: 'Jordan Lee',
    email: 'editor@opsatlas-demo.test',
    password: 'DemoEditor!2026',
    role: 'EDITOR',
    membershipId: IDS.memberships.editor,
  },
  {
    key: 'viewerOne',
    id: IDS.users.viewerOne,
    displayName: 'Sam Rivera',
    email: 'viewer1@opsatlas-demo.test',
    password: 'DemoViewer1!2026',
    role: 'VIEWER',
    membershipId: IDS.memberships.viewerOne,
  },
  {
    key: 'viewerTwo',
    id: IDS.users.viewerTwo,
    displayName: 'Taylor Kim',
    email: 'viewer2@opsatlas-demo.test',
    password: 'DemoViewer2!2026',
    role: 'VIEWER',
    membershipId: IDS.memberships.viewerTwo,
  },
];

const DEVELOPMENT_DATABASE = /(^|[-_])(dev|development|local|test|demo)([-_]|$)/i;
const DEMO_SEED_MARKER = 'opsatlas-development-demo-v1';

export function validateSeedTarget({
  nodeEnv,
  allowDemoSeed,
  mongodbUri,
  allowedMongoHost,
}) {
  if (nodeEnv !== 'development') {
    throw new Error('Demo seeding is permitted only when NODE_ENV=development');
  }
  if (allowDemoSeed !== 'true') {
    throw new Error('Set OPSATLAS_SEED_DEMO=true to explicitly enable demo seeding');
  }
  if (typeof mongodbUri !== 'string' || !mongodbUri) {
    throw new Error('MONGODB_URI is required for demo seeding');
  }

  let parsedUri;
  try {
    parsedUri = new URL(mongodbUri);
  } catch {
    throw new Error('MONGODB_URI must be a valid MongoDB connection URL');
  }
  if (!['mongodb:', 'mongodb+srv:'].includes(parsedUri.protocol)) {
    throw new Error('MONGODB_URI must use the mongodb or mongodb+srv protocol');
  }
  const allowedHost = typeof allowedMongoHost === 'string'
    ? allowedMongoHost.trim().toLowerCase()
    : '';
  if (!allowedHost || parsedUri.hostname.toLowerCase() !== allowedHost) {
    throw new Error('OPSATLAS_DEMO_SEED_HOST must exactly match the approved development MongoDB host');
  }
  const databaseName = decodeURIComponent(parsedUri.pathname.replace(/^\/+/, ''));
  if (!databaseName || !DEVELOPMENT_DATABASE.test(databaseName)) {
    throw new Error('The MongoDB database name must include dev, development, local, test, or demo');
  }
  return databaseName;
}

function objectId(id) {
  return new mongoose.Types.ObjectId(id);
}

async function upsert(Model, id, fields, identityFields) {
  const timestamp = new Date();
  const _id = objectId(id);
  const existing = await Model.collection.findOne({ _id });
  if (
    existing &&
    (
      existing.demoSeedKey !== DEMO_SEED_MARKER ||
      identityFields.some((field) => existing[field]?.toString() !== fields[field]?.toString())
    )
  ) {
    throw new Error(`Refusing to overwrite an unrelated ${Model.modelName} at demo seed ID ${id}`);
  }
  await Model.collection.updateOne(
    { _id },
    {
      $setOnInsert: {
        ...fields,
        demoSeedKey: DEMO_SEED_MARKER,
        createdAt: timestamp,
        updatedAt: timestamp,
      },
    },
    { upsert: true },
  );
}

export async function seedDemoData() {
  const { mongodbUri } = getEnv();
  const databaseName = validateSeedTarget({
    nodeEnv: process.env.NODE_ENV,
    allowDemoSeed: process.env.OPSATLAS_SEED_DEMO,
    mongodbUri,
    allowedMongoHost: process.env.OPSATLAS_DEMO_SEED_HOST,
  });

  await connectDatabase();
  try {
    await Promise.all([
      AuditEvent.init(),
      Handover.init(),
      HandoverAcknowledgment.init(),
      HandoverItem.init(),
      KnowledgeItem.init(),
      KnowledgeRevision.init(),
      Service.init(),
      Team.init(),
      TeamMembership.init(),
      User.init(),
    ]);

    const userIds = Object.fromEntries(
      await Promise.all(
        DEMO_ACCOUNTS.map(async (account) => {
          const existing = await User.findById(account.id).select('email').lean();
          if (existing && existing.email !== account.email) {
            throw new Error(`Refusing to overwrite an unrelated user at seed ID ${account.id}`);
          }
          const passwordHash = await bcrypt.hash(account.password, 12);
          await upsert(User, account.id, {
            displayName: account.displayName,
            email: account.email,
            passwordHash,
            status: 'active',
          }, ['email']);
          return [account.key, objectId(account.id)];
        }),
      ),
    );

    const teamId = objectId(IDS.team);
    await upsert(Team, IDS.team, {
      name: 'Northstar Engineering',
      slug: 'northstar-engineering-demo',
      createdBy: userIds.owner,
    }, ['slug']);

    for (const account of DEMO_ACCOUNTS) {
      await upsert(TeamMembership, account.membershipId, {
        teamId,
        userId: objectId(account.id),
        role: account.role,
        status: 'active',
        handoverVersion: 0,
      }, ['teamId', 'userId']);
    }

    const services = [
      {
        id: IDS.services.billing,
        name: 'Northstar Billing API',
        slug: 'northstar-billing-api',
        description: 'Processes fictional subscription invoices and payment events.',
        technologies: ['Node.js', 'Express', 'MongoDB'],
        ownerUserIds: [userIds.editor],
      },
      {
        id: IDS.services.eventStream,
        name: 'Northstar Event Stream',
        slug: 'northstar-event-stream',
        description: 'Moves synthetic operational events between internal services.',
        technologies: ['Node.js', 'Kafka'],
        ownerUserIds: [userIds.owner, userIds.editor],
      },
    ];
    for (const service of services) {
      await upsert(Service, service.id, {
        teamId,
        name: service.name,
        slug: service.slug,
        description: service.description,
        technologies: service.technologies,
        lifecycleStatus: 'ACTIVE',
        ownerUserIds: service.ownerUserIds,
        associationVersion: 0,
      }, ['teamId', 'slug']);
    }

    const documents = [
      {
        id: IDS.knowledge.billing,
        serviceId: objectId(IDS.services.billing),
        title: 'Billing API Recovery Runbook',
        description: 'Fictional steps for safely recovering delayed billing events.',
        bodyMarkdown: '# Billing recovery\\n\\n1. Check the synthetic queue depth.\\n2. Confirm the processor is healthy.\\n3. Replay only events marked safe to retry.',
        tags: ['billing', 'recovery', 'payments'],
        authorId: userIds.editor,
        revisionIds: [IDS.revisions.billingOne, IDS.revisions.billingTwo],
      },
      {
        id: IDS.knowledge.eventStream,
        serviceId: objectId(IDS.services.eventStream),
        title: 'Event Stream Lag Runbook',
        description: 'Fictional checks for diagnosing consumer lag.',
        bodyMarkdown: '# Consumer lag\\n\\n1. Compare synthetic producer and consumer rates.\\n2. Inspect the consumer group status.\\n3. Scale consumers only after checking downstream capacity.',
        tags: ['events', 'kafka', 'latency'],
        authorId: userIds.owner,
        revisionIds: [IDS.revisions.eventStreamOne, IDS.revisions.eventStreamTwo],
      },
    ];
    for (const document of documents) {
      await upsert(KnowledgeItem, document.id, {
        teamId,
        serviceId: document.serviceId,
        title: document.title,
        description: document.description,
        kind: 'runbook',
        bodyMarkdown: document.bodyMarkdown,
        tags: document.tags,
        status: 'published',
        authorId: document.authorId,
        currentRevision: 2,
        handoverRefsVersion: 0,
      }, ['teamId', 'title', 'kind']);
      for (const version of [1, 2]) {
        const revisionId = objectId(document.revisionIds[version - 1]);
        const revisionTimestamp = new Date(Date.now() - (2 - version) * 86400000);
        const revisionFields = {
          knowledgeItemId: objectId(document.id),
          teamId,
          version,
          title: document.title,
          description: document.description,
          kind: 'runbook',
          bodyMarkdown: version === 1 ? `${document.bodyMarkdown}\\n\\nReview the service health before resuming.` : document.bodyMarkdown,
          tags: document.tags,
          serviceId: document.serviceId,
          status: 'published',
          changedBy: document.authorId,
          changeNote: version === 1 ? 'Initial fictional runbook' : 'Published demo runbook',
          createdAt: revisionTimestamp,
        };
        const existingRevision = await KnowledgeRevision.collection.findOne({ _id: revisionId });
        if (
          existingRevision &&
          (existingRevision.demoSeedKey !== DEMO_SEED_MARKER ||
            existingRevision.knowledgeItemId.toString() !== revisionFields.knowledgeItemId.toString() ||
            existingRevision.teamId.toString() !== teamId.toString() ||
            existingRevision.version !== version)
        ) {
          throw new Error(`Refusing to overwrite an unrelated knowledge revision at seed ID ${revisionId}`);
        }
        await KnowledgeRevision.collection.updateOne(
          { _id: revisionId },
          {
            $setOnInsert: { ...revisionFields, demoSeedKey: DEMO_SEED_MARKER },
          },
          { upsert: true },
        );
      }
    }

    const now = Date.now();
    const currentPeriodStart = new Date(now - 2 * 60 * 60 * 1000);
    const currentPeriodEnd = new Date(now + 4 * 60 * 60 * 1000);
    const completedPeriodStart = new Date(now - 3 * 86400000);
    const completedPeriodEnd = new Date(now - 2 * 86400000);
    const handovers = [
      {
        id: IDS.handovers.current,
        serviceId: objectId(IDS.services.billing),
        fromUserId: userIds.editor,
        toUserId: userIds.viewerOne,
        title: 'Billing queue watch handover',
        summary: 'Monitor fictional retry volume through the next shift.',
        periodStart: currentPeriodStart,
        periodEnd: currentPeriodEnd,
        operationalNotes: 'Synthetic queue is currently stable. Confirm the retry rate before replaying events.',
        status: 'published',
        createdBy: userIds.editor,
      },
      {
        id: IDS.handovers.completed,
        serviceId: objectId(IDS.services.eventStream),
        fromUserId: userIds.owner,
        toUserId: userIds.viewerTwo,
        title: 'Event stream maintenance handover',
        summary: 'Completed fictional consumer lag review.',
        periodStart: completedPeriodStart,
        periodEnd: completedPeriodEnd,
        operationalNotes: 'No production or customer systems are represented in this demo.',
        status: 'closed',
        createdBy: userIds.owner,
      },
    ];
    for (const handover of handovers) {
      await upsert(Handover, handover.id, {
        teamId,
        serviceId: handover.serviceId,
        fromUserId: handover.fromUserId,
        toUserId: handover.toUserId,
        title: handover.title,
        summary: handover.summary,
        periodStart: handover.periodStart,
        periodEnd: handover.periodEnd,
        operationalNotes: handover.operationalNotes,
        status: handover.status,
        createdBy: handover.createdBy,
        activityVersion: 0,
      }, ['teamId', 'title']);
    }

    const items = [
      {
        id: IDS.items.current,
        handoverId: objectId(IDS.handovers.current),
        title: 'Review the billing retry queue',
        details: 'Check the fictional retry trend and escalate if the backlog grows.',
        ownerUserId: userIds.viewerOne,
        priority: 'HIGH',
        status: 'OPEN',
        dueAt: new Date(now + 3 * 60 * 60 * 1000),
        knowledgeItemId: objectId(IDS.knowledge.billing),
      },
      {
        id: IDS.items.completed,
        handoverId: objectId(IDS.handovers.completed),
        title: 'Confirm consumer lag returned to baseline',
        details: 'Record the final synthetic consumer lag check.',
        ownerUserId: userIds.editor,
        priority: 'MEDIUM',
        status: 'DONE',
        dueAt: completedPeriodEnd,
        knowledgeItemId: objectId(IDS.knowledge.eventStream),
      },
    ];
    for (const item of items) {
      await upsert(HandoverItem, item.id, {
        handoverId: item.handoverId,
        teamId,
        title: item.title,
        details: item.details,
        ownerUserId: item.ownerUserId,
        priority: item.priority,
        status: item.status,
        dueAt: item.dueAt,
        knowledgeItemId: item.knowledgeItemId,
      }, ['teamId', 'handoverId', 'title']);
    }

    const acknowledgedAt = new Date(now - 2 * 86400000);
    await upsert(HandoverAcknowledgment, IDS.acknowledgments.completed, {
      handoverId: objectId(IDS.handovers.completed),
      teamId,
      userId: userIds.viewerTwo,
      acknowledgedAt,
      note: 'Reviewed the fictional handover and completed the checklist.',
    }, ['teamId', 'handoverId', 'userId']);

    const auditEvents = [
      [IDS.audit.currentCreated, 'HANDOVER_CREATED', 'handover', IDS.handovers.current, userIds.editor, currentPeriodStart],
      [IDS.audit.currentPublished, 'HANDOVER_PUBLISHED', 'handover', IDS.handovers.current, userIds.editor, currentPeriodStart],
      [IDS.audit.currentItem, 'HANDOVER_ITEM_CREATED', 'handoverItem', IDS.items.current, userIds.editor, currentPeriodStart],
      [IDS.audit.completedCreated, 'HANDOVER_CREATED', 'handover', IDS.handovers.completed, userIds.owner, completedPeriodStart],
      [IDS.audit.completedPublished, 'HANDOVER_PUBLISHED', 'handover', IDS.handovers.completed, userIds.owner, completedPeriodStart],
      [IDS.audit.completedItem, 'HANDOVER_ITEM_CREATED', 'handoverItem', IDS.items.completed, userIds.owner, completedPeriodStart],
      [IDS.audit.completedAcknowledged, 'HANDOVER_ACKNOWLEDGED', 'handover', IDS.handovers.completed, userIds.viewerTwo, acknowledgedAt],
      [IDS.audit.completedClosed, 'HANDOVER_CLOSED', 'handover', IDS.handovers.completed, userIds.owner, completedPeriodEnd],
    ];
    for (const [id, action, resourceType, resourceId, actorUserId, createdAt] of auditEvents) {
      const eventId = objectId(id);
      const eventFields = {
        teamId,
        actorUserId,
        action,
        resourceType,
        resourceId: objectId(resourceId),
        metadata: {
          handoverId: objectId(
            resourceType === 'handover' ? resourceId : resourceId === IDS.items.current
              ? IDS.handovers.current
              : IDS.handovers.completed,
          ),
          seeded: true,
        },
        createdAt,
      };
      const existingEvent = await AuditEvent.collection.findOne({ _id: eventId });
      if (
        existingEvent &&
        (existingEvent.demoSeedKey !== DEMO_SEED_MARKER ||
          existingEvent.teamId.toString() !== eventFields.teamId.toString() ||
          existingEvent.actorUserId.toString() !== eventFields.actorUserId.toString() ||
          existingEvent.resourceId.toString() !== eventFields.resourceId.toString() ||
          existingEvent.resourceType !== eventFields.resourceType ||
          existingEvent.action !== eventFields.action)
      ) {
        throw new Error(`Refusing to overwrite an unrelated audit event at demo seed ID ${id}`);
      }
      await AuditEvent.collection.updateOne(
        { _id: eventId },
        { $setOnInsert: { ...eventFields, demoSeedKey: DEMO_SEED_MARKER } },
        { upsert: true },
      );
    }

    console.log(`Seeded fictional OpsAtlas demo data in the "${databaseName}" database.`);
  } finally {
    await disconnectDatabase();
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  seedDemoData().catch((error) => {
    console.error(`Demo seed failed: ${error.message}`);
    process.exitCode = 1;
  });
}
