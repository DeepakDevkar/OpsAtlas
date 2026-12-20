import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';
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

process.env.JWT_SECRET = 'acceptance-test-secret-with-at-least-thirty-two-characters';
process.env.NODE_ENV = 'test';

let mongo;
let app;

before(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(mongo.getUri());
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
  app = createApp();
});

after(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

async function createUser(email) {
  const agent = request.agent(app);
  const password = 'secure-password-123';
  await agent.post('/api/auth/register').send({
    displayName: email.split('@')[0],
    email,
    password,
  }).expect(202);
  const login = await agent.post('/api/auth/login').send({ email, password }).expect(200);
  return { agent, user: login.body.user };
}

test('complete acceptance: login, publish searchable knowledge, hand over work, acknowledge and audit', async () => {
  const owner = await createUser('acceptance-owner@example.com');
  const outgoing = await createUser('acceptance-outgoing@example.com');
  const incoming = await createUser('acceptance-incoming@example.com');

  const teamResponse = await owner.agent.post('/api/teams').send({ name: 'Acceptance Engineering' }).expect(201);
  const teamId = teamResponse.body.team.id;
  await owner.agent.post(`/api/teams/${teamId}/members`).send({
    email: outgoing.user.email,
    role: 'EDITOR',
  }).expect(202);
  await owner.agent.post(`/api/teams/${teamId}/members`).send({
    email: incoming.user.email,
    role: 'VIEWER',
  }).expect(202);

  const serviceResponse = await outgoing.agent.post(`/api/teams/${teamId}/services`).send({
    name: 'Fictional Billing API',
    description: 'Processes sample billing events for the demo team.',
    technologies: ['Node.js', 'MongoDB'],
  }).expect(201);
  const serviceId = serviceResponse.body.service._id;

  const knowledgeResponse = await outgoing.agent.post(`/api/teams/${teamId}/knowledge`).send({
    title: 'Billing Recovery Runbook',
    description: 'Safe steps for a fictional billing queue incident.',
    kind: 'runbook',
    bodyMarkdown: '# Recovery\\n\\n1. Check queue depth.\\n2. Replay safe events.',
    tags: ['billing', 'recovery'],
    serviceId,
  }).expect(201);
  const knowledgeId = knowledgeResponse.body.document._id;
  await outgoing.agent.post(`/api/knowledge/${knowledgeId}/publish`).expect(200);

  const search = await incoming.agent.get(`/api/teams/${teamId}/search?q=Billing`).expect(200);
  assert.equal(search.body.documents[0]._id, knowledgeId);
  assert.equal(search.body.documents[0].status, 'published');
  const viewedKnowledge = await incoming.agent.get(`/api/knowledge/${knowledgeId}`).expect(200);
  assert.equal(viewedKnowledge.body.document.title, 'Billing Recovery Runbook');

  const periodStart = new Date(Date.now() + 60_000);
  const periodEnd = new Date(periodStart.getTime() + 8 * 60 * 60 * 1000);
  const handoverResponse = await outgoing.agent.post(`/api/teams/${teamId}/handovers`).send({
    serviceId,
    fromUserId: outgoing.user.id,
    toUserId: incoming.user.id,
    title: 'Billing shift handover',
    summary: 'Transfer monitoring and recovery responsibilities.',
    periodStart: periodStart.toISOString(),
    periodEnd: periodEnd.toISOString(),
    operationalNotes: 'Escalate if queue depth exceeds the documented threshold.',
  }).expect(201);
  const handoverId = handoverResponse.body.handover._id;

  await outgoing.agent.post(`/api/handovers/${handoverId}/items`).send({
    title: 'Review queue depth',
    details: 'Confirm the queue remains within the documented threshold.',
    ownerUserId: outgoing.user.id,
    priority: 'HIGH',
    dueAt: periodEnd.toISOString(),
    knowledgeItemId: knowledgeId,
  }).expect(201);
  await outgoing.agent.post(`/api/handovers/${handoverId}/publish`).expect(200);
  const receivedHandover = await incoming.agent.get(`/api/handovers/${handoverId}`).expect(200);
  const handoverRecipient = receivedHandover.body.handover.toUserId;
  assert.equal(handoverRecipient?._id || handoverRecipient, incoming.user.id);
  const checklist = await incoming.agent.get(`/api/handovers/${handoverId}/items`).expect(200);
  const linkedRunbook = checklist.body.items[0].knowledgeItemId;
  assert.equal(linkedRunbook?._id || linkedRunbook, knowledgeId);

  await outgoing.agent.post(`/api/handovers/${handoverId}/acknowledgments`)
    .send({ note: 'Must not be accepted from the outgoing engineer.' })
    .expect(403);
  const acknowledgment = await incoming.agent
    .post(`/api/handovers/${handoverId}/acknowledgments`)
    .send({ userId: owner.user.id, note: 'I reviewed the handover and action items.' })
    .expect(201);
  assert.equal(acknowledgment.body.acknowledgment.userId._id, incoming.user.id);
  assert.equal(await HandoverAcknowledgment.countDocuments({ handoverId }), 1);

  const audit = await owner.agent
    .get(`/api/teams/${teamId}/audit-events?handoverId=${handoverId}`)
    .expect(200);
  assert.deepEqual(
    new Set(audit.body.events.map(({ action }) => action)),
    new Set(['HANDOVER_CREATED', 'HANDOVER_PUBLISHED', 'HANDOVER_ITEM_CREATED', 'HANDOVER_ACKNOWLEDGED']),
  );
  assert.equal(
    audit.body.events.find(({ action }) => action === 'HANDOVER_ACKNOWLEDGED').actorUserId._id,
    incoming.user.id,
  );
  assert.equal(await Handover.countDocuments({ _id: handoverId, status: 'published' }), 1);
});
