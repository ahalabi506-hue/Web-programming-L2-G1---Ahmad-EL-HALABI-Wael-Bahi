import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

let origin, server, db, folder;
before(async () => {
  folder = await mkdtemp(join(tmpdir(), 'switchyard-test-'));
  process.env.DATABASE_URL = 'file:' + join(folder, 'test.db');
  const cli = fileURLToPath(new URL('../node_modules/prisma/build/index.js', import.meta.url));
  execFileSync(process.execPath, [cli, 'migrate', 'deploy'], { stdio: 'pipe' });
  const { app } = await import('../src/app.js');
  ({ db } = await import('../src/db.js'));
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  origin = 'http://127.0.0.1:' + server.address().port;
});
after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  if (db) await db.$disconnect();
  if (folder) await rm(folder, { recursive: true, force: true });
});

async function request(method, path, status, data) {
  const res = await fetch(origin + '/api' + path, { method,
    headers: data ? { 'Content-Type': 'application/json' } : {},
    body: data ? JSON.stringify(data) : undefined
  });
  const body = await res.text();
  assert.equal(res.status, status, method + ' ' + path + ' → ' + body);
  if (status === 204) { assert.equal(body, ''); return; }
  return JSON.parse(body);
}
const story = title => request('POST', '/stories', 201, { title });
const scene = (book, title, isEnding = false) => request('POST', '/stories/' + book.id + '/scenes', 201, { title, isEnding });
const edge = (from, to, label) => request('POST', '/scenes/' + from.id + '/choices', 201, { label, toSceneId: to.id });
const start = (s, first) => request('PATCH', '/stories/' + s.id, 200, { startSceneId: first.id });
const publish = (s, status) => request('POST', '/stories/' + s.id + '/publish', status);

test('rule 1 rejects a foreign target on creation and update; the start must also belong', async () => {
  const a = await story('A'), b = await story('B');
  const first = await scene(a, 'A first'), last = await scene(a, 'A last', true), foreign = await scene(b, 'B first');
  const path = '/scenes/' + first.id + '/choices';
  await request('POST', path, 400, { label: 'Cross over', toSceneId: foreign.id });
  const c = await edge(first, last, 'Stay here');
  await request('PATCH', '/choices/' + c.id, 400, { toSceneId: foreign.id });
  await request('PATCH', '/stories/' + a.id, 400, { startSceneId: foreign.id });
  assert.equal((await request('GET', '/scenes/' + first.id, 200)).outgoing[0].toSceneId, last.id);
});

test('rule 2 rejects wrong-scene and wrong-story choices without moving the play', async () => {
  const s = await story('Signal'), a = await scene(s, 'Platform'), b = await scene(s, 'Bridge'), c = await scene(s, 'Home', true);
  const ab = await edge(a, b, 'Cross'), bc = await edge(b, c, 'Go home');
  const other = await story('Other'), x = await scene(other, 'Elsewhere'), y = await scene(other, 'End', true);
  const foreign = await edge(x, y, 'Jump');
  await start(s, a); await publish(s, 200);
  const play = await request('POST', '/plays', 201, { storyId: s.id });
  const path = '/plays/' + play.id;
  for (const bad of [bc.id, foreign.id]) {
    await request('POST', path + '/choices?currentSceneId=' + b.id, 409, { choiceId: bad });
    assert.equal((await request('GET', path, 200)).currentSceneId, a.id);
  }
  await request('POST', path + '/choices', 400, { choiceId: bc.id, currentSceneId: b.id });
  assert.equal((await request('POST', path + '/choices', 200, { choiceId: ab.id })).currentScene.id, b.id);
  const end = await request('POST', path + '/choices', 200, { choiceId: bc.id });
  assert.equal(end.currentScene.isEnding, true);
  assert.deepEqual(end.currentScene.outgoing, []);
});

test('rule 3 names separate graph errors, then publishes the same repaired story', async () => {
  const s = await story('Atlas'), a = await scene(s, 'Desk'), b = await scene(s, 'Sea', true);
  assert.equal((await publish(s, 409)).details.missingStart, true);
  await start(s, a);
  const err = await publish(s, 409);
  assert.deepEqual(err.details, { missingStart: false, unreachable: [{ id: b.id, title: 'Sea' }], deadEnds: [{ id: a.id, title: 'Desk' }] });
  await request('POST', '/plays', 409, { storyId: s.id });
  await edge(a, b, 'Set sail'); assert.equal((await publish(s, 200)).published, true);
  const play = await request('POST', '/plays', 201, { storyId: s.id });
  await request('PATCH', '/scenes/' + b.id, 200, { body: 'Salt.' });
  assert.equal((await request('GET', '/stories/' + s.id, 200)).published, false);
  await request('POST', '/plays/' + play.id + '/choices', 409, { choiceId: 1 });
});

test('scene deletion removes inbound and outbound choices, clears start and expires affected plays', async () => {
  const s = await story('Loop'), a = await scene(s, 'A'), b = await scene(s, 'B');
  await edge(a, b, 'Go'); await edge(b, a, 'Return'); await start(s, a); await publish(s, 200);
  const play = await request('POST', '/plays', 201, { storyId: s.id });
  await request('DELETE', '/scenes/' + a.id, 204);
  const saved = await request('GET', '/stories/' + s.id, 200);
  assert.equal(saved.startSceneId, null); assert.equal(saved.published, false);
  assert.deepEqual(saved.scenes[0].outgoing, []);
  await request('GET', '/plays/' + play.id, 404);
  await request('DELETE', '/stories/' + s.id, 204);
  await request('GET', '/scenes/' + b.id, 404);
});

test('endings, valid edits, search, pagination, missing records and malformed input', async () => {
  const s = await story('Unique test title'), a = await scene(s, 'Opening'), b = await scene(s, 'Ending', true);
  const c = await edge(a, b, 'Next');
  await request('PATCH', '/scenes/' + a.id, 409, { isEnding: true });
  await request('POST', '/scenes/' + b.id + '/choices', 409, { toSceneId: a.id, label: 'Back' });
  assert.equal((await request('PATCH', '/choices/' + c.id, 200, { label: 'Continue' })).label, 'Continue');
  await request('DELETE', '/choices/' + c.id, 204);
  const list = await request('GET', '/stories?published=false&q=Unique%20test%20title&perPage=1000', 200);
  assert.equal(list.items.length, 1); assert.equal(list.perPage, 50);
  assert.equal((await request('GET', '/stories/' + s.id + '/scenes', 200)).length, 2);
  await request('GET', '/stories?page=1.5', 400); await request('GET', '/stories?published=no', 400);
  await request('POST', '/stories', 400, { title: '  ' }); await request('GET', '/stories/abc', 400);
  await request('GET', '/scenes/2147483647', 404); await request('GET', '/missing', 404);
  await request('GET', '/stories/' + s.id + '/scenes', 200);
});
