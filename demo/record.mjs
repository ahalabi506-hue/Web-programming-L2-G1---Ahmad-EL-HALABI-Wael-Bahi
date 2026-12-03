import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../', import.meta.url));
const folder = await mkdtemp(join(tmpdir(), 'switchyard-recording-'));
const env = { ...process.env, DATABASE_URL: 'file:' + join(folder, 'demo.db'), PORT: '0' };
const cli = join(root, 'node_modules/prisma/build/index.js');
const checkOnly = process.argv.includes('--check');
let server, browser, context, page;
try {
  execFileSync(process.execPath, [cli, 'migrate', 'deploy'], { cwd: root, env });
  execFileSync(process.execPath, ['prisma/seed.js'], { cwd: root, env });
  server = spawn(process.execPath, ['src/server.js'], { cwd: root, env, stdio: ['ignore', 'pipe', 'inherit'] });
  const origin = await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.once('exit', code => reject(new Error('Server exited: ' + code)));
    server.stdout.on('data', chunk => {
      const match = chunk.toString().match(/http:\/\/127\.0\.0\.1:\d+/);
      if (match) resolve(match[0]);
    });
  });
  browser = await chromium.launch();
  context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, recordVideo: checkOnly ? undefined : { dir: folder, size: { width: 1440, height: 1000 } } });
  page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', err => pageErrors.push(err.message));
  page.setDefaultTimeout(16000);
  const started = Date.now();
  // Captions are an overlay on the actual browser recording. Requests use the running Express server.
  async function caption(text) {
    console.log(text);
    await page.evaluate(text => {
      let bar = document.querySelector('#film-caption');
      if (!bar) {
        bar = document.createElement('aside'); bar.id = 'film-caption';
        Object.assign(bar.style, { position:'fixed', bottom:'0', left:'0', right:'0', zIndex:'999',
          background:'#102f2e', color:'#fffdf4', padding:'14px 32px', font:'600 20px/1.4 Arial,sans-serif', pointerEvents:'none' });
        document.body.append(bar);
        document.documentElement.style.scrollPaddingBottom = '76px';
        document.body.style.paddingBottom = '80px';
      }
      bar.textContent = text;
    }, text);
  }
  async function until(seconds) { if (!checkOnly) await sleep(Math.max(0, started + seconds * 1000 - Date.now())); }
  const button = name => page.getByRole('button', { name, exact: true });
  const link = name => page.getByRole('link', { name, exact: true });
  const input = label => page.getByLabel(label, { exact: true });
  const title = name => page.getByRole('heading', { level: 1, name, exact: true }).waitFor();
  async function type(label, value) {
    const target = input(label);
    if (checkOnly) return target.fill(value);
    await target.fill(''); await target.pressSequentially(value, { delay: 32 });
  }
  async function createScene(name, body, ending, time) {
    await type('New scene title', name); await button('Add scene').click(); await title(name);
    await type('Scene text', body);
    if (ending) await input('This scene is an ending').check();
    await button('Save scene').click(); await page.getByText('Scene saved.', { exact: true }).waitFor();
    await until(time);
    await link('← The Night Ticket').click(); await title('The Night Ticket');
  }
  async function addChoice(source, label, destination, time) {
    await link(source).click(); await title(source);
    await type('Choice text', label); await input('Destination').selectOption({ label: destination });
    await until(time);
    await button('Add choice').click();
    await page.getByText(label + ' → ' + destination, { exact: true }).waitFor();
    await link('← The Night Ticket').click(); await title('The Night Ticket');
  }
  async function checked(path) {
    const response = await page.request.get(origin + path);
    assert.equal(response.status(), 200);
    return response.json();
  }

  await page.goto(origin);
  await title('Story library');
  await caption('Authoring a story  ·  The library holds published stories and drafts.');
  await until(5);
  await button('+ New story').click();
  await type('Story title', 'The Night Ticket');
  await type('Summary', 'A lost ticket, a quiet platform, and the first train home.');
  await until(13);
  await button('Create story').click(); await title('The Night Ticket');
  const storyId = Number(new URL(page.url()).hash.split('/').pop());
  await caption('A new story starts as a draft. Give it three scenes and choose where the reader begins.');
  await until(19);
  await createScene('Ticket window', 'A single paper ticket waits on the sill. A bell rings beyond the gate.', false, 32);
  await caption('The middle scene gives the reader a second decision point.');
  await createScene('Platform nine', 'The first headlights catch the rain. The doors slide open.', false, 45);
  await caption('An ending can have no outgoing choices. Mark the final scene before saving.');
  await createScene('First train', 'The train crosses the river just as the city wakes. You are going home.', true, 59);
  await input('Start scene').selectOption({ label: 'Ticket window' });
  await button('Save details').click(); await page.getByText('Story details saved.', { exact:true }).waitFor();
  await caption('Wire the opening choice to Platform nine. First train is still disconnected.');
  await addChoice('Ticket window', 'Walk to the platform', 'Platform nine', 73);
  await until(78);
  await button('Publish story').click();
  await page.getByRole('alert').getByText('Dead ends', { exact:true }).waitFor();
  await caption('Publication refused  ·  First train is unreachable. Platform nine has no way forward.');
  await until(92);
  await caption('Repair the same draft by connecting Platform nine to the ending.');
  await addChoice('Platform nine', 'Board the train', 'First train', 103);
  await button('Publish story').click(); await button('Play story →').waitFor();
  await caption('Publication succeeds  ·  Every scene is now reachable from the start.');
  await until(116);
  await button('Play story →').click(); await title('Ticket window');
  await caption('Playing the published story  ·  The server starts the reader at Ticket window.');
  await until(126);
  await button('Walk to the platform').click(); await title('Platform nine');
  await caption('The first choice advances the stored playthrough to Platform nine.');
  await until(136);
  await button('Board the train').click(); await title('First train');
  await page.getByRole('heading', { name:'The end', exact:true }).waitFor();
  await caption('The reader reaches First train. This playthrough is complete.');
  await until(147);
  await button('Play again').click(); await title('Ticket window');
  const playId = Number(new URL(page.url()).hash.split('/').pop());
  const story = await checked('/api/stories/' + storyId);
  const middle = story.scenes.find(s => s.title === 'Platform nine');
  const illegal = middle.outgoing.find(c => c.label === 'Board the train').id;
  const before = await checked('/api/plays/' + playId);
  const html = await readFile(new URL('./rest-client.html', import.meta.url), 'utf8');
  // Serve the recording-only REST tool on the same origin. All /api URLs still hit Express.
  await page.route('**/__demo-inspector', route => route.fulfill({ contentType:'text/html', body:html }));
  await page.goto(origin + '/__demo-inspector');
  await input('Playthrough ID').fill(String(playId)); await input('Choice ID').fill(String(illegal));
  await caption('A fresh playthrough starts at Ticket window. Read its current position from the API.');
  await button('GET position').click(); await page.locator('.entry').first().waitFor();
  await until(161);
  await caption('Send “Board the train” early. That choice belongs to Platform nine.');
  await button('POST choice').click(); await page.locator('[data-status="409"]').waitFor();
  await until(175);
  await button('GET position').click();
  await page.locator('.entry').nth(2).waitFor();
  await page.locator('.entry').nth(2).scrollIntoViewIfNeeded();
  const after = await checked('/api/plays/' + playId);
  assert.equal(after.currentSceneId, before.currentSceneId);
  assert.equal(after.currentScene.title, 'Ticket window');
  await caption('409 Conflict  ·  Both GETs show scene #' + before.currentSceneId + ' (Ticket window). The rejected choice moved nothing.');
  await until(193);
  assert.deepEqual(pageErrors, []);
  if (!checkOnly) {
    const video = page.video();
    await context.close(); context = null;
    const raw = await video.path();
    await mkdir(join(root, 'demo'), { recursive:true });
    const output = join(root, 'demo/switchyard-demo.mp4');
    execFileSync('ffmpeg', ['-hide_banner','-loglevel','error','-y','-i',raw,'-c:v','libx264','-preset','veryfast','-crf','25','-pix_fmt','yuv420p','-movflags','+faststart',output]);
    const duration = Number(execFileSync('ffprobe', ['-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',output], { encoding:'utf8' }));
    assert.ok(duration >= 180 && duration <= 300, 'Required video duration, got ' + duration);
    console.log('Verified screen recording: ' + output + ' (' + duration.toFixed(1) + ' seconds)');
  } else console.log('Browser rehearsal passed.');
} catch (error) {
  if (page && !page.isClosed()) console.error(await page.locator('body').ariaSnapshot().catch(() => 'Page unavailable'));
  throw error;
} finally {
  if (context) await context.close();
  if (browser) await browser.close();
  if (server && server.exitCode === null && server.signalCode === null) {
    const exit = once(server, 'exit'); server.kill(); await exit;
  }
  await rm(folder, { recursive:true, force:true });
}
