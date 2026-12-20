import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';
import { seedDemoData, validateSeedTarget } from '../scripts/seed-demo.js';
import { createApp } from '../src/app.js';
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

const developmentTarget = {
  nodeEnv: 'development',
  allowDemoSeed: 'true',
  mongodbUri: 'mongodb://127.0.0.1:27017/opsatlas_dev',
  allowedMongoHost: '127.0.0.1',
};

let mongo;
let originalEnvironment;

before(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  originalEnvironment = {
    MONGODB_URI: process.env.MONGODB_URI,
    NODE_ENV: process.env.NODE_ENV,
    OPSATLAS_SEED_DEMO: process.env.OPSATLAS_SEED_DEMO,
    OPSATLAS_DEMO_SEED_HOST: process.env.OPSATLAS_DEMO_SEED_HOST,
    JWT_SECRET: process.env.JWT_SECRET,
  };
  process.env.MONGODB_URI = mongo.getUri('opsatlas_dev');
  process.env.NODE_ENV = 'development';
  process.env.OPSATLAS_SEED_DEMO = 'true';
  process.env.OPSATLAS_DEMO_SEED_HOST = '127.0.0.1';
  process.env.JWT_SECRET = 'seed-test-secret-with-at-least-thirty-two-characters';
});

after(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
  for (const [key, value] of Object.entries(originalEnvironment || {})) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

test('demo seed requires development mode and an explicit opt-in', () => {
  assert.throws(
    () => validateSeedTarget({ ...developmentTarget, nodeEnv: 'production' }),
    /only when NODE_ENV=development/,
  );
  assert.throws(
    () => validateSeedTarget({ ...developmentTarget, nodeEnv: undefined }),
    /only when NODE_ENV=development/,
  );
  assert.throws(
    () => validateSeedTarget({ ...developmentTarget, allowDemoSeed: 'false' }),
    /explicitly enable demo seeding/,
  );
});

test('demo seed rejects database names without a development marker', () => {
  assert.throws(
    () => validateSeedTarget({
      ...developmentTarget,
      mongodbUri: 'mongodb+srv://user:password@cluster.example.net/opsatlas?retryWrites=true',
      allowedMongoHost: 'cluster.example.net',
    }),
    /database name must include/,
  );
});

test('demo seed requires the configured MongoDB host to match exactly', () => {
  assert.throws(
    () => validateSeedTarget({
      ...developmentTarget,
      allowedMongoHost: 'production.example.net',
    }),
    /must exactly match the approved development MongoDB host/,
  );
});

test('demo seed accepts an explicitly opted-in isolated development database', () => {
  assert.equal(validateSeedTarget(developmentTarget), 'opsatlas_dev');
});

test('demo seed creates fictional records once and preserves workflow progress on rerun', async () => {
  await seedDemoData();
  await mongoose.connect(process.env.MONGODB_URI);
  const demoOwner = await request.agent(createApp())
    .post('/api/auth/login')
    .send({ email: 'owner@opsatlas-demo.test', password: 'DemoOwner!2026' })
    .expect(200);
  assert.equal(demoOwner.body.user.email, 'owner@opsatlas-demo.test');

  const countsAfterFirstRun = {
    users: await User.countDocuments(),
    teams: await Team.countDocuments(),
    memberships: await TeamMembership.countDocuments(),
    services: await Service.countDocuments(),
    knowledge: await KnowledgeItem.countDocuments(),
    revisions: await KnowledgeRevision.countDocuments(),
    handovers: await Handover.countDocuments(),
    items: await HandoverItem.countDocuments(),
    acknowledgments: await HandoverAcknowledgment.countDocuments(),
    auditEvents: await AuditEvent.countDocuments(),
  };
  assert.deepEqual(countsAfterFirstRun, {
    users: 4,
    teams: 1,
    memberships: 4,
    services: 2,
    knowledge: 2,
    revisions: 4,
    handovers: 2,
    items: 2,
    acknowledgments: 1,
    auditEvents: 8,
  });
  assert.equal(
    (await Handover.findById('660000000000000000000040')).toUserId.toString(),
    '660000000000000000000003',
  );
  assert.equal(
    (await HandoverAcknowledgment.findOne()).userId.toString(),
    '660000000000000000000004',
  );
  assert.equal(await Handover.countDocuments({ fromUserId: null }), 0);
  assert.equal(await HandoverItem.countDocuments({ ownerUserId: null }), 0);
  assert.equal(await AuditEvent.countDocuments({ actorUserId: null }), 0);

  const billingServiceId = new mongoose.Types.ObjectId('660000000000000000000020');
  await Service.collection.updateOne(
    { _id: billingServiceId },
    { $set: { description: 'Unrelated development data' }, $unset: { demoSeedKey: '' } },
  );
  await mongoose.disconnect();
  await assert.rejects(seedDemoData(), /Refusing to overwrite an unrelated Service/);
  await mongoose.connect(process.env.MONGODB_URI);
  assert.equal((await Service.findById(billingServiceId)).description, 'Unrelated development data');
  await Service.collection.updateOne(
    { _id: billingServiceId },
    { $set: { demoSeedKey: 'opsatlas-development-demo-v1' } },
  );

  const currentHandoverId = new mongoose.Types.ObjectId('660000000000000000000040');
  await Handover.updateOne({ _id: currentHandoverId }, { $set: { status: 'closed' } });
  await mongoose.disconnect();
  await seedDemoData();
  await mongoose.connect(process.env.MONGODB_URI);

  assert.deepEqual(
    {
      users: await User.countDocuments(),
      teams: await Team.countDocuments(),
      memberships: await TeamMembership.countDocuments(),
      services: await Service.countDocuments(),
      knowledge: await KnowledgeItem.countDocuments(),
      revisions: await KnowledgeRevision.countDocuments(),
      handovers: await Handover.countDocuments(),
      items: await HandoverItem.countDocuments(),
      acknowledgments: await HandoverAcknowledgment.countDocuments(),
      auditEvents: await AuditEvent.countDocuments(),
    },
    countsAfterFirstRun,
  );
  assert.equal((await Handover.findById(currentHandoverId)).status, 'closed');
});
