'use strict';
/* Tès lafimen: HTTP + WebSocket siyalizasyon (estidyo + kamera) */
const { spawn } = require('child_process');
const path = require('path');
const WebSocket = require('ws');

const PORT = 18099;
const base = `http://127.0.0.1:${PORT}`;
let passed = 0, failed = 0;
function check(name, cond) {
  if (cond) { passed++; console.log('PASS', name); }
  else { failed++; console.log('FAIL', name); }
}
const wait = (ms) => new Promise(r => setTimeout(r, ms));

function connect() {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`);
    ws.inbox = [];
    ws.on('message', (d) => ws.inbox.push(JSON.parse(d.toString())));
    ws.on('open', () => resolve(ws));
    ws.on('error', reject);
  });
}
async function waitFor(ws, kind, timeout = 3000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const found = ws.inbox.find(m => m.kind === kind);
    if (found) return found;
    await wait(50);
  }
  return null;
}

(async () => {
  const env = { ...process.env, PORT: String(PORT), HOST: '127.0.0.1' };
  // Itilize ws ki deja enstale si node_modules lokal la poko la
  try { require.resolve('ws', { paths: [path.join(__dirname, '..')] }); }
  catch { env.NODE_PATH = path.join(__dirname, '..', '..', 'whatching-server', 'node_modules'); }
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let bootLog = '';
  server.stdout.on('data', d => bootLog += d);
  server.stderr.on('data', d => bootLog += d);
  try {
    // Tann sèvè a
    let up = false;
    for (let i = 0; i < 40 && !up; i++) {
      try { const r = await fetch(base + '/health'); up = r.ok; } catch { await wait(150); }
    }
    check('server boot + /health', up);

    const home = await (await fetch(base + '/')).text();
    check('studio page served', home.includes('NEVS LIVE STUDIO') && home.includes('programCanvas'));
    const cam = await (await fetch(base + '/camera.html')).text();
    check('camera page served', cam.includes('NEVS LIVE CAMERA'));
    const info = await (await fetch(base + '/api/info')).json();
    check('/api/info maxCameras=10, rtmp off', info.maxCameras === 10 && info.rtmp.available === false);
    const rtmp = await fetch(base + '/api/rtmp/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    check('/api/rtmp/start honest 501', rtmp.status === 501);
    const traversal = await fetch(base + '/../server.js');
    check('path traversal blocked', traversal.status === 403 || traversal.status === 404);

    const studio = await connect();
    studio.send(JSON.stringify({ kind: 'join', role: 'studio', room: 'TEST123' }));
    check('studio joined', !!(await waitFor(studio, 'joined')));

    const studio2 = await connect();
    studio2.send(JSON.stringify({ kind: 'join', role: 'studio', room: 'TEST123' }));
    const taken = await waitFor(studio2, 'error');
    check('second studio rejected', taken && taken.error === 'studio_taken');
    studio2.close();

    const cam1 = await connect();
    cam1.send(JSON.stringify({ kind: 'join', role: 'camera', room: 'TEST123', slot: 3, name: 'Telefòn 1' }));
    const joined1 = await waitFor(cam1, 'joined');
    check('camera joined slot 3', joined1 && joined1.slot === 3);
    check('studio notified camera-online', !!(await waitFor(studio, 'camera-online')));

    const cam2 = await connect();
    cam2.send(JSON.stringify({ kind: 'join', role: 'camera', room: 'TEST123', slot: 3, name: 'Telefòn 2' }));
    const joined2 = await waitFor(cam2, 'joined');
    check('slot conflict -> auto slot', joined2 && joined2.slot !== 3 && joined2.slot >= 1);

    // Relè offer studio -> camera, answer camera -> studio
    studio.inbox.length = 0; cam1.inbox.length = 0;
    studio.send(JSON.stringify({ kind: 'offer', slot: 3, sdp: { type: 'offer', sdp: 'x' } }));
    const offer = await waitFor(cam1, 'offer');
    check('offer relayed to camera', !!offer && offer.from === 'studio');
    cam1.send(JSON.stringify({ kind: 'answer', sdp: { type: 'answer', sdp: 'y' } }));
    const answer = await waitFor(studio, 'answer');
    check('answer relayed to studio with slot', !!answer && answer.slot === 3);

    // Kontwòl zoom
    cam1.inbox.length = 0;
    studio.send(JSON.stringify({ kind: 'control', slot: 3, action: 'zoom', delta: 0.5 }));
    const ctrl = await waitFor(cam1, 'control');
    check('control relayed', !!ctrl && ctrl.action === 'zoom');

    // Kick
    studio.send(JSON.stringify({ kind: 'kick', slot: joined2.slot }));
    check('kick delivered', !!(await waitFor(cam2, 'kicked')));

    cam1.close(); studio.close();
    await wait(300);
    const health = await (await fetch(base + '/health')).json();
    check('room cleaned after disconnect', health.rooms === 0);
  } catch (e) {
    failed++; console.log('FAIL exception', e.message, bootLog);
  } finally {
    server.kill();
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
