import { strict as assert } from 'node:assert';
import { ChildProcess, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { after, before, describe, it } from 'node:test';

const PORT = 4173 + Math.floor(Math.random() * 500);
const BASE = `http://127.0.0.1:${PORT}`;
const root = path.resolve(import.meta.dirname, '..');
let server: ChildProcess;
let tmp: string;

async function call(method: string, url: string, token?: string, body?: unknown) {
  const res = await fetch(BASE + url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, json: text ? JSON.parse(text) : null };
}

before(async () => {
  // Run against a throw-away working directory so .data/ in the repo is never touched.
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'adt-api-'));
  server = spawn(process.execPath, ['--import', pathToFileURL(path.join(root, 'node_modules/tsx/dist/loader.mjs')).href, path.join(root, 'server.ts'), '--port', String(PORT)], {
    cwd: tmp,
    env: { ...process.env, NODE_ENV: 'production' },
    stdio: 'ignore',
  });
  // Production mode serves the built dist/ folder; /api/health tells us the server is up.
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      if (r.ok) return;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Server did not start in time');
});
after(async () => {
  if (server && server.exitCode === null) {
    const closed = new Promise((resolve) => server.once('exit', resolve));
    server.kill();
    await closed;
  }
  try {
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {
    /* temp folder cleanup is best effort */
  }
});


describe('API: health & auth', () => {
  it('GET /api/health returns ok', async () => {
    const r = await call('GET', '/api/health');
    assert.equal(r.status, 200);
    assert.equal(r.json.ok, true);
  });
  it('protected routes return 401 without a token', async () => {
    for (const url of ['/api/subjects', '/api/deadlines', '/api/reminders', '/api/auth/me']) {
      assert.equal((await call('GET', url)).status, 401, url);
    }
  });
  it('register validates input and returns field errors', async () => {
    const r = await call('POST', '/api/auth/register', undefined, { name: '', email: 'bad', password: '123' });
    assert.equal(r.status, 400);
    assert.ok(r.json.fieldErrors.name && r.json.fieldErrors.email && r.json.fieldErrors.password);
  });
  it('register -> duplicate rejected -> login works -> wrong password 401', async () => {
    const creds = { name: 'Test Student', email: 'student@test.dev', password: 'secret12' };
    const reg = await call('POST', '/api/auth/register', undefined, creds);
    assert.equal(reg.status, 201);
    assert.ok(reg.json.token.startsWith('adt_'));
    assert.equal(reg.json.user.passwordHash, undefined, 'password hash must never be returned');
    assert.equal((await call('POST', '/api/auth/register', undefined, creds)).status, 400);
    assert.equal((await call('POST', '/api/auth/login', undefined, { email: creds.email, password: creds.password })).status, 200);
    assert.equal((await call('POST', '/api/auth/login', undefined, { email: creds.email, password: 'wrong-pass' })).status, 401);
  });
  it('GET /api/auth/me and logout invalidate the session', async () => {
    const reg = await call('POST', '/api/auth/register', undefined, { name: 'Me', email: 'me@test.dev', password: 'secret12' });
    const t = reg.json.token;
    assert.equal((await call('GET', '/api/auth/me', t)).json.user.email, 'me@test.dev');
    assert.equal((await call('POST', '/api/auth/logout', t)).status, 204);
    assert.equal((await call('GET', '/api/auth/me', t)).status, 401);
  });
  it('Google sign-in fails cleanly when no client id is configured', async () => {
    const r = await call('POST', '/api/auth/google', undefined, {});
    assert.equal(r.status, 401);
  });
});

describe('API: subjects, deadlines, reminders', () => {
  let token = '';
  let otherToken = '';
  let subjectId = '';
  let deadlineId = '';
  const due = new Date(Date.now() + 3 * 86_400_000).toISOString();

  before(async () => {
    token = (await call('POST', '/api/auth/register', undefined, { name: 'Owner', email: 'owner@test.dev', password: 'secret12' })).json.token;
    otherToken = (await call('POST', '/api/auth/register', undefined, { name: 'Other', email: 'other@test.dev', password: 'secret12' })).json.token;
  });

  it('POST /api/subjects creates a subject (code upper-cased)', async () => {
    const r = await call('POST', '/api/subjects', token, { name: 'Software Engineering', code: 'cc106', instructor: 'Prof. Gabrentina' });
    assert.equal(r.status, 201);
    assert.equal(r.json.subject.code, 'CC106');
    subjectId = r.json.subject.id;
  });
  it('POST /api/subjects rejects missing fields', async () => {
    assert.equal((await call('POST', '/api/subjects', token, { name: '', code: '', instructor: '' })).status, 400);
  });
  it('POST /api/deadlines validates required fields', async () => {
    const r = await call('POST', '/api/deadlines', token, { title: '', description: '', dueDate: '', subjectId: '', type: '' });
    assert.equal(r.status, 400);
    assert.ok(r.json.fieldErrors.title && r.json.fieldErrors.dueDate && r.json.fieldErrors.subjectId);
  });
  it('POST /api/deadlines creates a PENDING deadline with a reminder', async () => {
    const remindAt = new Date(Date.now() + 86_400_000).toISOString();
    const r = await call('POST', '/api/deadlines', token, {
      title: 'Final paper', description: 'Sections 8-16', dueDate: due, subjectId, type: 'PROJECT',
      reminder: { remindAt, channel: 'EMAIL' },
    });
    assert.equal(r.status, 201);
    assert.equal(r.json.deadline.status, 'PENDING');
    assert.equal(r.json.deadline.reminders.length, 1);
    deadlineId = r.json.deadline.id;
  });
  it('rejects a reminder later than the due date', async () => {
    const r = await call('POST', '/api/reminders', token, {
      deadlineId, remindAt: new Date(Date.now() + 30 * 86_400_000).toISOString(), channel: 'PUSH',
    });
    assert.equal(r.status, 400);
  });
  it('GET /api/deadlines filters by status and subject', async () => {
    assert.equal((await call('GET', '/api/deadlines?status=PENDING', token)).json.deadlines.length, 1);
    assert.equal((await call('GET', '/api/deadlines?status=COMPLETED', token)).json.deadlines.length, 0);
    assert.equal((await call('GET', `/api/deadlines?subjectId=${subjectId}`, token)).json.deadlines.length, 1);
  });
  it('POST /transition follows the state machine and blocks invalid moves', async () => {
    const start = await call('POST', `/api/deadlines/${deadlineId}/transition`, token, { event: 'START_WORKING' });
    assert.equal(start.json.deadline.status, 'IN_PROGRESS');
    const bad = await call('POST', `/api/deadlines/${deadlineId}/transition`, token, { event: 'START_WORKING' });
    assert.equal(bad.status, 400);
    const done = await call('POST', `/api/deadlines/${deadlineId}/transition`, token, { event: 'MARK_COMPLETE' });
    assert.equal(done.json.deadline.status, 'COMPLETED');
  });
  it('users cannot see or modify each other\'s data', async () => {
    assert.equal((await call('GET', '/api/deadlines', otherToken)).json.deadlines.length, 0);
    assert.equal((await call('PATCH', `/api/deadlines/${deadlineId}`, otherToken, { title: 'hacked' })).status, 400);
    assert.equal((await call('DELETE', `/api/deadlines/${deadlineId}`, otherToken)).status, 400);
  });
  it('GET /api/reminders lists the owner\'s reminders and the worker runs', async () => {
    assert.equal((await call('GET', '/api/reminders', token)).json.reminders.length, 1);
    assert.equal((await call('POST', '/api/reminders/run-worker', token)).status, 200);
  });
  it('DELETE removes the deadline and its reminders', async () => {
    assert.equal((await call('DELETE', `/api/deadlines/${deadlineId}`, token)).status, 204);
    assert.equal((await call('GET', '/api/reminders', token)).json.reminders.length, 0);
  });
  it('DELETE /api/subjects removes the subject', async () => {
    assert.equal((await call('DELETE', `/api/subjects/${subjectId}`, token)).status, 204);
  });
});
