'use strict';
/*
 * NEVS LIVE STUDIO — sèvè siyalizasyon (Faz 1)
 * - Sèvi fichye estatik public/ (estidyo + paj kamera telefòn)
 * - WebSocket /ws : chanm (room) ak kòd, 1 estidyo + jiska 10 kamera (CAM 1-10)
 * - Relè siyal WebRTC (offer/answer/ICE) ak kontwòl kamera (zoom/flash/focus)
 * - RTMP/Facebook/YouTube : PA aktive nan Faz 1 (navigateur pa ka voye RTMP).
 *   Endpoint /api/rtmp/* reponn 501 klèman — Faz 2 ap bezwen relay ffmpeg/RTMP.
 * Sekirite: kòd chanm nan se sèl pwoteksyon Faz 1 la. Pa pataje l piblikman.
 * Mete sèvè a dèyè HTTPS an pwodiksyon (kamera telefòn egzije HTTPS).
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, 'public');
const MAX_CAMERAS = 10;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;

  if (p === '/health') return sendJson(res, 200, { ok: true, app: 'NEVS LIVE STUDIO', phase: 1, rooms: rooms.size });
  if (p === '/api/info') {
    return sendJson(res, 200, {
      app: 'NEVS LIVE STUDIO', phase: 1, maxCameras: MAX_CAMERAS,
      rtmp: { available: false, reason: 'Faz 2: relay ffmpeg/RTMP poko enstale. Navigateur pa ka voye RTMP dirèkteman.' },
    });
  }
  if (p.startsWith('/api/rtmp/')) {
    // Onèt: pa gen fo LIVE. Faz 2 = pwosesis ffmpeg ki resevwa program stream la
    // (WebRTC/WHIP oswa chunks) epi pouse l an RTMP bay Facebook/YouTube/custom.
    return sendJson(res, 501, {
      ok: false, error: 'rtmp_not_available_phase1',
      message: 'Difize Facebook/YouTube/RTMP poko aktive (Faz 1). Li bezwen relay ffmpeg/RTMP nan Faz 2. Anrejistreman lokal la mache.',
    });
  }

  // Fichye estatik
  let filePath = path.join(PUBLIC_DIR, p === '/' ? 'index.html' : p);
  if (!filePath.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('404 — pa jwenn'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

// ---------- Chanm / siyalizasyon ----------
/** rooms: Map<code, {studio: ws|null, cameras: Map<slot, {ws,name,meta}>}> */
const rooms = new Map();

function getRoom(code) {
  if (!rooms.has(code)) rooms.set(code, { studio: null, cameras: new Map() });
  return rooms.get(code);
}
function roster(room) {
  return [...room.cameras.entries()].map(([slot, c]) => ({ slot, name: c.name, meta: c.meta || {} }))
    .sort((a, b) => a.slot - b.slot);
}
function send(ws, obj) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); }
function broadcastRoster(room) {
  const msg = { kind: 'roster', cameras: roster(room), studioOnline: !!room.studio };
  send(room.studio, msg);
  for (const c of room.cameras.values()) send(c.ws, msg);
}
function cleanupRoom(code) {
  const room = rooms.get(code);
  if (room && !room.studio && room.cameras.size === 0) rooms.delete(code);
}

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 256 * 1024 });

wss.on('connection', (ws) => {
  ws.nevs = { id: crypto.randomUUID(), role: null, room: null, slot: null, name: '' };
  const joinTimer = setTimeout(() => { if (!ws.nevs.role) ws.close(4001, 'join timeout'); }, 15000);

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }
    const me = ws.nevs;

    if (msg.kind === 'join') {
      const code = String(msg.room || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
      if (code.length < 4) return send(ws, { kind: 'error', error: 'bad_room', message: 'Kòd chanm nan dwe gen omwen 4 karaktè.' });
      const room = getRoom(code);
      me.room = code;
      me.name = String(msg.name || '').slice(0, 40);

      if (msg.role === 'studio') {
        if (room.studio && room.studio !== ws && room.studio.readyState === 1) {
          return send(ws, { kind: 'error', error: 'studio_taken', message: 'Gen yon estidyo deja konekte nan chanm sa a.' });
        }
        me.role = 'studio';
        room.studio = ws;
        clearTimeout(joinTimer);
        send(ws, { kind: 'joined', role: 'studio', room: code, id: me.id });
        broadcastRoster(room);
        return;
      }
      if (msg.role === 'camera') {
        let slot = Number(msg.slot) || 0;
        if (slot < 1 || slot > MAX_CAMERAS || (room.cameras.has(slot) && room.cameras.get(slot).ws !== ws)) {
          slot = 0;
          for (let i = 1; i <= MAX_CAMERAS; i++) if (!room.cameras.has(i)) { slot = i; break; }
          if (!slot) return send(ws, { kind: 'error', error: 'room_full', message: 'Tout 10 kamera yo pran.' });
        }
        me.role = 'camera';
        me.slot = slot;
        room.cameras.set(slot, { ws, name: me.name || ('CAM ' + slot), meta: msg.meta || {} });
        clearTimeout(joinTimer);
        send(ws, { kind: 'joined', role: 'camera', room: code, slot, id: me.id });
        broadcastRoster(room);
        // Notifye estidyo a pou l kòmanse WebRTC offer la
        send(room.studio, { kind: 'camera-online', slot, name: me.name });
        return;
      }
      return send(ws, { kind: 'error', error: 'bad_role', message: 'Wòl envalid.' });
    }

    if (!me.role || !me.room) return;
    const room = rooms.get(me.room);
    if (!room) return;

    // Relè siyal WebRTC + kontwòl
    if (['offer', 'answer', 'ice', 'control', 'renegotiate'].includes(msg.kind)) {
      if (me.role === 'studio') {
        const target = room.cameras.get(Number(msg.slot));
        if (target) send(target.ws, { ...msg, from: 'studio' });
      } else if (me.role === 'camera') {
        send(room.studio, { ...msg, slot: me.slot, from: 'camera' });
      }
      return;
    }
    if (msg.kind === 'meta' && me.role === 'camera') {
      const c = room.cameras.get(me.slot);
      if (c) { c.meta = { ...c.meta, ...(msg.meta || {}) }; broadcastRoster(room); }
      return;
    }
    if (msg.kind === 'kick' && me.role === 'studio') {
      const target = room.cameras.get(Number(msg.slot));
      if (target) { send(target.ws, { kind: 'kicked' }); target.ws.close(4002, 'kicked'); }
      return;
    }
    if (msg.kind === 'ping') return send(ws, { kind: 'pong', t: msg.t });
  });

  ws.on('close', () => {
    clearTimeout(joinTimer);
    const me = ws.nevs;
    if (!me.room) return;
    const room = rooms.get(me.room);
    if (!room) return;
    if (me.role === 'studio' && room.studio === ws) room.studio = null;
    if (me.role === 'camera' && me.slot && room.cameras.get(me.slot)?.ws === ws) {
      room.cameras.delete(me.slot);
      send(room.studio, { kind: 'camera-offline', slot: me.slot });
    }
    broadcastRoster(room);
    cleanupRoom(me.room);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`NEVS LIVE STUDIO (Faz 1) sou http://${HOST}:${PORT}`);
  console.log(`Estidyo: /   Kamera telefòn: /camera.html   Sante: /health`);
});
