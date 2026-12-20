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

process.env.JWT_SECRET = 'handover-test-secret-with-at-least-thirty-two-characters';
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
  await agent.post('/api/auth/register').send({
    displayName: email.split('@')[0],
    email,
    password: 'secure-password-123',
  }).expect(202);
  const login = await agent.post('/api/auth/login').send({
    email,
    password: 'secure-password-123',
  }).expect(200);
  return { agent, user: login.body.user };
}

async function createTeam(agent, name) {
  const response = await agent.post('/api/teams').send({ name }).expect(201);
  return response.body.team.id;
}

async function addMember(owner, teamId, email, role) {
  await owner.post(`/api/teams/${teamId}/members`).send({ email, role }).expect(202);
}

test('handover workflow validates team references, protects acknowledgment, and records audit activity', async () => {
  const owner = await createUser('handover-owner@example.com');
  const editor = await createUser('handover-editor@example.com');
  const incoming = await createUser('handover-incoming@example.com');
  const otherMember = await createUser('handover-other@example.com');
  const outsider = await createUser('handover-outsider@example.com');
  const teamId = await createTeam(owner.agent, 'Handover Operations');
  const otherTeamId = await createTeam(outsider.agent, 'Separate Operations');
  await addMember(owner.agent, teamId, editor.user.email, 'EDITOR');
  await addMember(owner.agent, teamId, incoming.user.email, 'VIEWER');
  await addMember(owner.agent, teamId, otherMember.user.email, 'EDITOR');

  const serviceResponse = await owner.agent.post(`/api/teams/${teamId}/services`).send({
    name: 'Payments API',
    technologies: ['Node.js', 'MongoDB'],
  }).expect(201);
  const serviceId = serviceResponse.body.service._id;
  const runbookResponse = await owner.agent.post(`/api/teams/${teamId}/knowledge`).send({
    title: 'Payment Recovery Runbook',
    kind: 'runbook',
    bodyMarkdown: '# Recovery\\n\\nCheck the queue and replay safe events.',
  }).expect(201);
  const runbookId = runbookResponse.body.document._id;
  await owner.agent.post(`/api/knowledge/${runbookId}/publish`).expect(200);

  const invalidParticipants = await owner.agent.post(`/api/teams/${teamId}/handovers`).send({
    serviceId,
    fromUserId: owner.user.id,
    toUserId: outsider.user.id,
    title: 'Invalid cross-team handover',
    periodStart: '2025-01-01T10:00:00.000Z',
    periodEnd: '2025-01-01T11:00:00.000Z',
  });
  assert.equal(invalidParticipants.status, 400);
  const sameParticipant = await owner.agent.post(`/api/teams/${teamId}/handovers`).send({
    serviceId,
    fromUserId: owner.user.id,
    toUserId: owner.user.id,
    title: 'Same participant handover',
    periodStart: '2025-01-01T10:00:00.000Z',
    periodEnd: '2025-01-01T11:00:00.000Z',
  });
  assert.equal(sameParticipant.status, 400);

  const createResponse = await owner.agent.post(`/api/teams/${teamId}/handovers`).send({
    serviceId,
    fromUserId: owner.user.id,
    toUserId: incoming.user.id,
    title: 'Payments evening handover',
    summary: 'Transfer incident context and active recovery work.',
    periodStart: '2025-01-01T10:00:00.000Z',
    periodEnd: '2025-01-01T18:00:00.000Z',
    operationalNotes: 'The retry queue is monitored in the operations dashboard.',
  }).expect(201);
  const handoverId = createResponse.body.handover._id;
  assert.equal(createResponse.body.handover.status, 'draft');
  assert.equal(createResponse.body.handover.toUserId._id, incoming.user.id);

  const itemResponse = await editor.agent.post(`/api/handovers/${handoverId}/items`).send({
    title: 'Review retry queue',
    details: 'Confirm no events are stuck before shift end.',
    ownerUserId: editor.user.id,
    priority: 'HIGH',
    dueAt: '2025-01-01T17:00:00.000Z',
    knowledgeItemId: runbookId,
  }).expect(201);
  const itemId = itemResponse.body.item._id;
  assert.equal(itemResponse.body.item.knowledgeItemId._id, runbookId);
  const memberList = await owner.agent.get(`/api/teams/${teamId}/members`).expect(200);
  const editorMembership = memberList.body.members.find(({ id }) => id === editor.user.id);
  const incomingMembership = memberList.body.members.find(({ id }) => id === incoming.user.id);
  await owner.agent.delete(`/api/teams/${teamId}/members/${editorMembership.membershipId}`).expect(409);
  await owner.agent.delete(`/api/teams/${teamId}/members/${incomingMembership.membershipId}`).expect(409);
  await owner.agent.delete(`/api/teams/${teamId}`).expect(409);
  await owner.agent.delete(`/api/services/${serviceId}`).expect(409);
  await owner.agent.delete(`/api/knowledge/${runbookId}`).expect(409);

  await outsider.agent.get(`/api/handovers/${handoverId}`).expect(404);
  assert.equal(
    (await incoming.agent.get(`/api/teams/${teamId}/handovers`).expect(200)).body.pagination.total,
    0,
  );
  const staleDraftResponse = await owner.agent.post(`/api/teams/${teamId}/handovers`).send({
    serviceId,
    fromUserId: owner.user.id,
    toUserId: otherMember.user.id,
    title: 'Stale draft relationships',
    periodStart: '2025-01-02T10:00:00.000Z',
    periodEnd: '2025-01-02T11:00:00.000Z',
  }).expect(201);
  const staleAssigneeResponse = await owner.agent.post(`/api/teams/${teamId}/handovers`).send({
    serviceId,
    fromUserId: owner.user.id,
    toUserId: incoming.user.id,
    title: 'Stale assignee relationship',
    periodStart: '2025-01-03T10:00:00.000Z',
    periodEnd: '2025-01-03T11:00:00.000Z',
  }).expect(201);
  await editor.agent.post(`/api/handovers/${staleAssigneeResponse.body.handover._id}/items`).send({
    title: 'Follow up with the team',
    ownerUserId: otherMember.user.id,
    dueAt: '2025-01-02T11:00:00.000Z',
  }).expect(201);
  await TeamMembership.updateOne(
    { teamId, userId: otherMember.user.id },
    { $set: { status: 'inactive' } },
  );
  await owner.agent.post(`/api/handovers/${staleDraftResponse.body.handover._id}/publish`).expect(409);
  await owner.agent.post(`/api/handovers/${staleAssigneeResponse.body.handover._id}/publish`).expect(409);

  await owner.agent.post(`/api/handovers/${handoverId}/publish`).expect(200);
  const publishedList = await incoming.agent.get(`/api/teams/${teamId}/handovers`).expect(200);
  assert.equal(publishedList.body.handovers[0]._id, handoverId);
  const visibleItems = await incoming.agent.get(`/api/handovers/${handoverId}/items`).expect(200);
  assert.equal(visibleItems.body.items[0]._id, itemId);

  await editor.agent.post(`/api/handovers/${handoverId}/acknowledgments`)
    .send({ note: 'Not the designated recipient' })
    .expect(403);
  const acknowledgmentResponse = await incoming.agent
    .post(`/api/handovers/${handoverId}/acknowledgments`)
    .send({ userId: owner.user.id, note: 'I have reviewed the handover.' })
    .expect(201);
  assert.equal(acknowledgmentResponse.body.acknowledgment.userId._id, incoming.user.id);
  await incoming.agent.post(`/api/handovers/${handoverId}/acknowledgments`)
    .send({ note: 'Duplicate acknowledgment' })
    .expect(409);
  assert.equal(await HandoverAcknowledgment.countDocuments({ handoverId }), 1);

  await editor.agent.patch(`/api/handover-items/${itemId}`).send({ status: 'IN_PROGRESS' }).expect(200);
  await editor.agent.get(`/api/teams/${teamId}/audit-events?handoverId=${handoverId}`).expect(403);
  const audit = await owner.agent
    .get(`/api/teams/${teamId}/audit-events?handoverId=${handoverId}`)
    .expect(200);
  assert.deepEqual(
    new Set(audit.body.events.map(({ action }) => action)),
    new Set([
      'HANDOVER_CREATED',
      'HANDOVER_PUBLISHED',
      'HANDOVER_ITEM_CREATED',
      'HANDOVER_ITEM_UPDATED',
      'HANDOVER_ACKNOWLEDGED',
    ]),
  );
  assert.equal(
    audit.body.events.find(({ action }) => action === 'HANDOVER_ACKNOWLEDGED').actorUserId._id,
    incoming.user.id,
  );

  await owner.agent.post(`/api/handovers/${handoverId}/close`).expect(200);
  await owner.agent.post(`/api/handovers/${handoverId}/acknowledgments`).send({}).expect(409);
  assert.equal(await Handover.countDocuments({ teamId: otherTeamId }), 0);
  assert.equal(
    await AuditEvent.countDocuments({
      resourceType: 'handover',
      resourceId: handoverId,
      action: 'HANDOVER_CLOSED',
    }),
    1,
  );
});
