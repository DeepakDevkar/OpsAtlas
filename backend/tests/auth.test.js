import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Team } from '../src/models/Team.js';
import { TeamMembership } from '../src/models/TeamMembership.js';
import { User } from '../src/models/User.js';

process.env.JWT_SECRET = 'test-secret-with-more-than-thirty-two-characters';
process.env.NODE_ENV = 'test';

let mongo;
let app;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await Promise.all([User.init(), Team.init(), TeamMembership.init()]);
  app = createApp();
});

after(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

async function register(email, displayName = 'Engineer') {
  const agent = request.agent(app);
  const response = await agent
    .post('/api/auth/register')
    .send({ displayName, email, password: 'secure-password-123' });
  assert.equal(response.status, 202);
  const login = await agent
    .post('/api/auth/login')
    .send({ email, password: 'secure-password-123' });
  assert.equal(login.status, 200);
  return { agent, user: login.body.user };
}

test('registers, authenticates the current user, and clears the HTTP-only session cookie on logout', async () => {
  const agent = request.agent(app);
  const registered = await agent
    .post('/api/auth/register')
    .send({ displayName: 'First Engineer', email: 'first@example.com', password: 'secure-password-123' });

  assert.equal(registered.status, 202);
  assert.equal('set-cookie' in registered.headers, false);
  const login = await agent
    .post('/api/auth/login')
    .send({ email: 'first@example.com', password: 'secure-password-123' });
  assert.equal(login.status, 200);
  assert.equal(login.body.user.email, 'first@example.com');
  assert.equal('passwordHash' in login.body.user, false);
  assert.match(login.headers['set-cookie'][0], /HttpOnly/i);
  assert.match(login.headers['set-cookie'][0], /SameSite=Strict/i);

  const currentUser = await agent.get('/api/auth/me');
  assert.equal(currentUser.status, 200);
  assert.equal(currentUser.body.user.id, login.body.user.id);

  const logout = await agent.post('/api/auth/logout');
  assert.equal(logout.status, 204);
  assert.equal((await agent.get('/api/auth/me')).status, 401);
});

test('rejects invalid passwords and invalid registration input', async () => {
  await register('password-check@example.com');

  const invalidPassword = await request(app)
    .post('/api/auth/login')
    .send({ email: 'password-check@example.com', password: 'incorrect-password' });
  assert.equal(invalidPassword.status, 401);
  assert.equal(invalidPassword.body.error.message, 'Invalid email or password');

  const weakPassword = await request(app)
    .post('/api/auth/register')
    .send({ displayName: 'Short', email: 'short@example.com', password: 'short' });
  assert.equal(weakPassword.status, 400);

  const tooManyPasswordBytes = await request(app)
    .post('/api/auth/register')
    .send({ displayName: 'Unicode', email: 'unicode@example.com', password: '😀'.repeat(19) });
  assert.equal(tooManyPasswordBytes.status, 400);
});

test('does not disclose whether a registration email already exists', async () => {
  const newAccount = await request(app)
    .post('/api/auth/register')
    .send({ displayName: 'New Account', email: 'same@example.com', password: 'secure-password-123' });
  const duplicate = await request(app)
    .post('/api/auth/register')
    .send({ displayName: 'Duplicate', email: 'same@example.com', password: 'secure-password-123' });

  assert.equal(newAccount.status, 202);
  assert.deepEqual(duplicate.body, newAccount.body);
  assert.equal(duplicate.status, newAccount.status);
});

test('assigns the team creator OWNER and enforces roles and team isolation', async () => {
  const { agent: ownerAgent } = await register('owner@example.com', 'Team Owner');
  const { agent: editorAgent } = await register('editor@example.com', 'Editor');
  const { agent: viewerAgent } = await register('viewer@example.com', 'Viewer');
  const { agent: outsiderAgent } = await register('outsider@example.com', 'Outsider');

  const createdTeam = await ownerAgent.post('/api/teams').send({ name: 'Platform Team' });
  assert.equal(createdTeam.status, 201);
  const teamId = createdTeam.body.team.id;
  assert.equal(createdTeam.body.team.role, 'OWNER');

  const addEditor = await ownerAgent
    .post(`/api/teams/${teamId}/members`)
    .send({ email: 'editor@example.com', role: 'EDITOR' });
  const addViewer = await ownerAgent
    .post(`/api/teams/${teamId}/members`)
    .send({ email: 'viewer@example.com', role: 'VIEWER' });
  assert.equal(addEditor.status, 202);
  assert.equal(addViewer.status, 202);

  const editorCannotManage = await editorAgent.patch(`/api/teams/${teamId}`).send({ name: 'Changed' });
  assert.equal(editorCannotManage.status, 403);
  const viewerCanRead = await viewerAgent.get(`/api/teams/${teamId}/members`);
  assert.equal(viewerCanRead.status, 200);
  const viewerCannotAddMember = await viewerAgent
    .post(`/api/teams/${teamId}/members`)
    .send({ email: 'outsider@example.com', role: 'VIEWER' });
  assert.equal(viewerCannotAddMember.status, 403);
  const ownerCannotAssignOwnerRole = await ownerAgent
    .post(`/api/teams/${teamId}/members`)
    .send({ email: 'outsider@example.com', role: 'OWNER' });
  assert.equal(ownerCannotAssignOwnerRole.status, 400);

  const unrelatedTeam = await outsiderAgent.post('/api/teams').send({ name: 'Other Team' });
  assert.equal(unrelatedTeam.status, 201);
  const crossTeamRead = await outsiderAgent.get(`/api/teams/${teamId}/members`);
  assert.equal(crossTeamRead.status, 404);
  const crossTeamWrite = await outsiderAgent.patch(`/api/teams/${teamId}`).send({ name: 'Intrusion' });
  assert.equal(crossTeamWrite.status, 404);
  const crossOriginWrite = await ownerAgent
    .patch(`/api/teams/${teamId}`)
    .set('Origin', 'https://untrusted.example')
    .send({ name: 'Intrusion' });
  assert.equal(crossOriginWrite.status, 403);

  const current = await editorAgent.get('/api/auth/me');
  assert.equal(current.status, 200);
  assert.deepEqual(current.body.teams.map(({ role }) => role), ['EDITOR']);
});

test('requires authentication for protected team endpoints', async () => {
  const response = await request(app).get('/api/teams');
  assert.equal(response.status, 401);
});

test('sets secure authentication cookies in production', async () => {
  const previousEnvironment = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'first@example.com', password: 'secure-password-123' });
    assert.equal(response.status, 200);
    assert.match(response.headers['set-cookie'][0], /HttpOnly/i);
    assert.match(response.headers['set-cookie'][0], /Secure/i);
    assert.match(response.headers['set-cookie'][0], /SameSite=Strict/i);
  } finally {
    if (previousEnvironment === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnvironment;
  }
});
