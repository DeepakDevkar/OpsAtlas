import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { KnowledgeItem } from '../src/models/KnowledgeItem.js';
import { KnowledgeRevision } from '../src/models/KnowledgeRevision.js';
import { Service } from '../src/models/Service.js';
import { Team } from '../src/models/Team.js';
import { TeamMembership } from '../src/models/TeamMembership.js';
import { User } from '../src/models/User.js';

process.env.JWT_SECRET = 'knowledge-test-secret-with-at-least-thirty-two-characters';
process.env.NODE_ENV = 'test';

let mongo;
let app;

before(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(mongo.getUri());
  await Promise.all([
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

test('service CRUD validates team-owned owners and returns filtered paginated records', async () => {
  const owner = await createUser('services-owner@example.com');
  const editor = await createUser('services-editor@example.com');
  const outsider = await createUser('services-outsider@example.com');
  const teamId = await createTeam(owner.agent, 'Service Registry');
  const outsiderTeamId = await createTeam(outsider.agent, 'Other Services');
  await addMember(owner.agent, teamId, editor.user.email, 'EDITOR');

  const created = await owner.agent.post(`/api/teams/${teamId}/services`).send({
    name: 'Atlas API',
    description: 'Handles engineering workflows.',
    technologies: ['Node.js', 'MongoDB'],
    lifecycleStatus: 'ACTIVE',
    ownerUserIds: [editor.user.id],
  }).expect(201);
  const serviceId = created.body.service._id;
  assert.equal(created.body.service.teamId, teamId);
  assert.deepEqual(created.body.service.technologies, ['Node.js', 'MongoDB']);

  const invalidOwner = await owner.agent.post(`/api/teams/${teamId}/services`).send({
    name: 'Invalid Owner Service',
    ownerUserIds: [outsider.user.id],
  });
  assert.equal(invalidOwner.status, 400);

  await owner.agent.post(`/api/teams/${teamId}/services`).send({
    name: 'Worker',
    technologies: ['Node.js'],
    lifecycleStatus: 'PLANNED',
  }).expect(201);

  const filtered = await owner.agent
    .get(`/api/teams/${teamId}/services?q=MongoDB&lifecycleStatus=ACTIVE&page=1&limit=1`)
    .expect(200);
  assert.equal(filtered.body.pagination.total, 1);
  assert.equal(filtered.body.services[0]._id, serviceId);
  await owner.agent.get(`/api/teams/${teamId}/services?page=1abc`).expect(400);

  const updated = await owner.agent.patch(`/api/services/${serviceId}`).send({
    description: 'Updated service description',
    lifecycleStatus: 'MAINTENANCE',
    ownerUserIds: [owner.user.id],
  }).expect(200);
  assert.equal(updated.body.service.lifecycleStatus, 'MAINTENANCE');
  assert.equal(updated.body.service.description, 'Updated service description');

  await outsider.agent.get(`/api/services/${serviceId}`).expect(404);
  await outsider.agent.patch(`/api/services/${serviceId}`).send({ name: 'Cross-team' }).expect(404);
  await outsider.agent.get(`/api/teams/${teamId}/services`).expect(404);
  await owner.agent.get(`/api/teams/${outsiderTeamId}/services`).expect(404);

  const deleted = await owner.agent.delete(`/api/services/${serviceId}`).expect(204);
  assert.equal(deleted.text, '');
});

test('knowledge drafts, publication, revisions, search, validation, and team access work together', async () => {
  const owner = await createUser('knowledge-owner@example.com');
  const editor = await createUser('knowledge-editor@example.com');
  const viewer = await createUser('knowledge-viewer@example.com');
  const outsider = await createUser('knowledge-outsider@example.com');
  const teamId = await createTeam(owner.agent, 'Knowledge Team');
  const outsiderTeamId = await createTeam(outsider.agent, 'Other Knowledge Team');
  await addMember(owner.agent, teamId, editor.user.email, 'EDITOR');
  await addMember(owner.agent, teamId, viewer.user.email, 'VIEWER');

  const serviceResponse = await owner.agent.post(`/api/teams/${teamId}/services`).send({
    name: 'Scheduler',
    technologies: ['JavaScript'],
  }).expect(201);
  const serviceId = serviceResponse.body.service._id;

  const draftResponse = await owner.agent.post(`/api/teams/${teamId}/knowledge`).send({
    title: 'Scheduler Recovery',
    description: 'Restore scheduled processing after an outage.',
    kind: 'runbook',
    bodyMarkdown: '# Recovery\\n\\n1. Inspect worker logs.',
    tags: ['scheduler', 'recovery'],
    serviceId,
  }).expect(201);
  const documentId = draftResponse.body.document._id;
  assert.equal(draftResponse.body.document.status, 'draft');
  assert.equal(draftResponse.body.document.currentRevision, 1);
  assert.equal((await viewer.agent.get(`/api/teams/${teamId}/knowledge`)).body.pagination.total, 0);

  const invalidService = await owner.agent.post(`/api/teams/${teamId}/knowledge`).send({
    title: 'Wrong Service',
    kind: 'guide',
    bodyMarkdown: 'Content',
    serviceId: '000000000000000000000000',
  });
  assert.equal(invalidService.status, 400);

  await owner.agent.post(`/api/knowledge/${documentId}/publish`).expect(200);
  const publishedSearch = await viewer.agent.get(`/api/teams/${teamId}/search?q=Scheduler`).expect(200);
  assert.equal(publishedSearch.body.pagination.total, 1);
  assert.equal(publishedSearch.body.documents[0]._id, documentId);
  await viewer.agent.get(`/api/teams/${teamId}/search?q=Scheduler&limit=1.5`).expect(400);

  const current = await editor.agent.get(`/api/knowledge/${documentId}`).expect(200);
  const edited = await editor.agent.patch(`/api/knowledge/${documentId}`).send({
    title: 'Scheduler Recovery Updated',
    bodyMarkdown: '# Updated recovery procedure',
    tags: ['scheduler'],
    expectedRevision: current.body.document.currentRevision,
    changeNote: 'Refresh recovery steps',
  }).expect(200);
  assert.equal(edited.body.document.currentRevision, 3);
  assert.equal(edited.body.document.status, 'published');

  const revisionsAfterEdit = await editor.agent.get(`/api/knowledge/${documentId}/revisions`).expect(200);
  assert.deepEqual(
    revisionsAfterEdit.body.revisions.map(({ version }) => version),
    [3, 2, 1],
  );
  assert.equal(revisionsAfterEdit.body.revisions[1].bodyMarkdown, '# Recovery\\n\\n1. Inspect worker logs.');

  const staleEdit = await editor.agent.patch(`/api/knowledge/${documentId}`).send({
    title: 'Stale content',
    expectedRevision: 1,
  });
  assert.equal(staleEdit.status, 409);

  const updatedSearch = await viewer.agent.get(`/api/teams/${teamId}/search?q=Updated`).expect(200);
  assert.equal(updatedSearch.body.pagination.total, 1);

  await viewer.agent.patch(`/api/knowledge/${documentId}`).send({ title: 'Viewer edit' }).expect(403);
  await outsider.agent.get(`/api/knowledge/${documentId}`).expect(404);
  await outsider.agent.get(`/api/knowledge/${documentId}/revisions`).expect(404);
  await outsider.agent.get(`/api/teams/${teamId}/search?q=Updated`).expect(404);
  await owner.agent.get(`/api/teams/${outsiderTeamId}/knowledge`).expect(404);

  const dashboard = await owner.agent.get(`/api/teams/${teamId}/dashboard`).expect(200);
  assert.equal(dashboard.body.totals.services, 1);
  assert.equal(dashboard.body.totals.publishedRunbooks, 1);
  assert.equal(dashboard.body.recentKnowledge[0].title, 'Scheduler Recovery Updated');

  await owner.agent.post(`/api/teams/${teamId}/knowledge`).send({
    title: 'Unpublished guide',
    kind: 'guide',
    bodyMarkdown: 'Private draft content',
  }).expect(201);
  const editorDrafts = await owner.agent
    .get(`/api/teams/${teamId}/knowledge?status=draft&page=1&limit=1`)
    .expect(200);
  assert.equal(editorDrafts.body.pagination.total, 1);
  await viewer.agent.get(`/api/knowledge/${documentId}/revisions`).expect(200);
  const viewerDashboard = await viewer.agent.get(`/api/teams/${teamId}/dashboard`).expect(200);
  assert.equal(viewerDashboard.body.totals.draftDocuments, 0);
  assert.equal(
    viewerDashboard.body.recentKnowledge.some(({ title }) => title === 'Unpublished guide'),
    false,
  );

  await editor.agent.delete(`/api/knowledge/${documentId}`).expect(204);
  assert.equal(await KnowledgeRevision.countDocuments({ knowledgeItemId: documentId }), 0);
});

test('prevents deleting services that still have linked documents and hides drafts from viewers', async () => {
  const owner = await createUser('service-links-owner@example.com');
  const viewer = await createUser('service-links-viewer@example.com');
  const teamId = await createTeam(owner.agent, 'Linked Resources');
  await addMember(owner.agent, teamId, viewer.user.email, 'VIEWER');

  const serviceResponse = await owner.agent.post(`/api/teams/${teamId}/services`).send({
    name: 'Linked API',
  }).expect(201);
  const serviceId = serviceResponse.body.service._id;
  const documentResponse = await owner.agent.post(`/api/teams/${teamId}/knowledge`).send({
    title: 'Private draft',
    kind: 'guide',
    bodyMarkdown: 'Draft body',
    serviceId,
  }).expect(201);
  const documentId = documentResponse.body.document._id;

  await owner.agent.delete(`/api/services/${serviceId}`).expect(409);
  await viewer.agent.get(`/api/knowledge/${documentId}`).expect(404);
  await viewer.agent.get(`/api/knowledge/${documentId}/revisions`).expect(404);

  await owner.agent.patch(`/api/knowledge/${documentId}`).send({ serviceId: null }).expect(200);
  await owner.agent.delete(`/api/services/${serviceId}`).expect(204);
});
