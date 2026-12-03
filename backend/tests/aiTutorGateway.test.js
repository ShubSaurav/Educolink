import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import app from '../src/app.js';
import { signToken } from '../src/lib/token.js';
import { upsertUser, loadDb } from '../src/lib/db.js';
import { deriveScopedLiveKitRoom, buildInternalHeaders } from '../src/services/aiTutor.service.js';

let server;
let baseUrl;

test.before(async () => {
  await loadDb();
  await upsertUser({
    id: 'test_learner_gw_1',
    name: 'Test Learner',
    email: 'learner_gw_test@educolink.local',
    role: 'learner',
  });
  await upsertUser({
    id: 'test_wellwisher_gw_1',
    name: 'Test Wellwisher',
    email: 'wellwisher_gw_test@educolink.local',
    role: 'wellwisher',
  });

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Existing EducoLink endpoints remain healthy and untouched', async () => {
  const health = await fetch(`${baseUrl}/api/health`);
  assert.equal(health.status, 200);
  const hJson = await health.json();
  assert.equal(hJson.ok, true);

  const mods = await fetch(`${baseUrl}/api/modules`);
  assert.equal(mods.status, 200);
  const mJson = await mods.json();
  assert.ok(Array.isArray(mJson.modules));

  const lk = await fetch(`${baseUrl}/api/livekit/status`);
  assert.equal(lk.status, 200);
});

test('AI Tutor gateway rejects unauthenticated requests with 401', async () => {
  const r1 = await fetch(`${baseUrl}/api/ai-tutor/sessions`);
  assert.equal(r1.status, 401);

  const r2 = await fetch(`${baseUrl}/api/ai-tutor/memory`);
  assert.equal(r2.status, 401);

  const r3 = await fetch(`${baseUrl}/api/ai-tutor/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'Explain binary search', student_id: 'spoofed' }),
  });
  assert.equal(r3.status, 401);
});

test('AI Tutor gateway enforces learner role (rejects wellwisher with 403)', async () => {
  const wwToken = signToken({ sub: 'test_wellwisher_gw_1', email: 'wellwisher_gw_test@educolink.local' });
  const r = await fetch(`${baseUrl}/api/ai-tutor/sessions`, {
    headers: { Authorization: `Bearer ${wwToken}` },
  });
  assert.equal(r.status, 403);
});

test('AI Tutor voice token isolates room prefix from Professor Alex', async () => {
  const room = deriveScopedLiveKitRoom('test_learner_gw_1', 'sess_99');
  assert.ok(room.startsWith('ai-tutor-'));
  assert.notEqual(room, 'alex-classroom');

  const hdrs = buildInternalHeaders('test_learner_gw_1');
  assert.equal(hdrs['X-Student-Id'], 'test_learner_gw_1');
});

test('AI Tutor rejects disallowed upload extensions cleanly', async () => {
  const learnerToken = signToken({ sub: 'test_learner_gw_1', email: 'learner_gw_test@educolink.local' });
  const form = new FormData();
  form.append('file', new Blob(['malicious binary'], { type: 'application/x-msdownload' }), 'malware.exe');

  const r = await fetch(`${baseUrl}/api/ai-tutor/documents/upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${learnerToken}` },
    body: form,
  });
  assert.equal(r.status, 500); // Multer fileFilter error
});
