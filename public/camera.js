'use strict';
/* NEVS LIVE CAMERA — paj kamera telefòn (Android + iPhone navigateur) */
const $ = (id) => document.getElementById(id);
for (let i = 1; i <= 10; i++) $('slotSelect').insertAdjacentHTML('beforeend', `<option value="${i}">CAM ${i}</option>`);
const params = new URLSearchParams(location.search);
if (params.get('room')) $('roomCode').value = params.get('room').toUpperCase();
if (params.get('slot')) $('slotSelect').value = params.get('slot');

let stream = null, ws = null, pc = null, facing = 'environment', torchOn = false, mySlot = 0, reconnectTimer = null;
const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

function status(t, cls) { const el = $('status'); el.textContent = t; el.className = 'big-status ' + (cls || ''); }

async function getStream() {
  const [w, h] = $('resSelect').value.split('x').map(Number);
  const constraints = {
    video: { facingMode: facing, width: { ideal: w }, height: { ideal: h }, frameRate: { ideal: 30 } },
    audio: $('audioToggle').checked ? { echoCancellation: true, noiseSuppression: true } : false,
  };
  return navigator.mediaDevices.getUserMedia(constraints);
}

function setupZoom() {
  const track = stream?.getVideoTracks()[0];
  const caps = track?.getCapabilities?.() || {};
  const range = $('zoomRange');
  if (caps.zoom) {
    range.min = caps.zoom.min; range.max = caps.zoom.max; range.step = caps.zoom.step || 0.1;
    range.value = track.getSettings().zoom || caps.zoom.min;
    $('capInfo').textContent = `Zoom ${caps.zoom.min}×–${caps.zoom.max}× disponib.`;
  } else {
    range.min = 1; range.max = 1; range.value = 1;
    $('capInfo').textContent = 'Telefòn sa a pa bay kontwòl zoom nan navigateur a.';
  }
  $('zoomLabel').textContent = Number(range.value).toFixed(1) + '×';
  const s = track?.getSettings() || {};
  if (s.width) $('capInfo').textContent += ` Rezolisyon reyèl: ${s.width}×${s.height}.`;
}

async function applyZoom(z) {
  const track = stream?.getVideoTracks()[0];
  if (!track) return;
  try { await track.applyConstraints({ advanced: [{ zoom: Number(z) }] }); $('zoomLabel').textContent = Number(z).toFixed(1) + '×'; } catch {}
}
$('zoomRange').addEventListener('input', (e) => applyZoom(e.target.value));

async function setTorch(on) {
  const track = stream?.getVideoTracks()[0];
  const caps = track?.getCapabilities?.() || {};
  if (!caps.torch) { status('Flash pa disponib sou kamera sa a', 'warn'); return; }
  try { await track.applyConstraints({ advanced: [{ torch: on }] }); torchOn = on; } catch {}
}
$('flashBtn').onclick = () => setTorch(!torchOn);

function connectWs() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(`${proto}://${location.host}/ws`);
  ws.onopen = () => {
    ws.send(JSON.stringify({
      kind: 'join', role: 'camera',
      room: $('roomCode').value.trim().toUpperCase(),
      slot: Number($('slotSelect').value) || 0,
      name: $('camName').value.trim(),
      meta: { facing, ua: navigator.userAgent.slice(0, 60) },
    }));
  };
  ws.onmessage = async (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.kind === 'joined') {
      mySlot = msg.slot;
      status(`✅ Konekte kòm CAM ${mySlot} — ap tann estidyo a…`, 'ok');
    } else if (msg.kind === 'error') {
      status('⚠️ ' + (msg.message || msg.error), 'err');
    } else if (msg.kind === 'offer') {
      await answerOffer(msg.sdp);
    } else if (msg.kind === 'ice' && pc && msg.candidate) {
      try { await pc.addIceCandidate(msg.candidate); } catch {}
    } else if (msg.kind === 'control') {
      handleControl(msg);
    } else if (msg.kind === 'kicked') {
      status('Administratè a dekonekte kamera sa a', 'warn'); stopAll(false);
    } else if (msg.kind === 'roster') {
      if (mySlot) status(msg.studioOnline ? `🔴 CAM ${mySlot} — estidyo a konekte` : `CAM ${mySlot} — ap tann estidyo a…`, msg.studioOnline ? 'ok' : '');
    }
  };
  ws.onclose = () => {
    if (stream) { status('Koneksyon koupe — ap rekonekte…', 'warn'); reconnectTimer = setTimeout(connectWs, 2500); }
  };
}

async function answerOffer(sdp) {
  if (pc) pc.close();
  pc = new RTCPeerConnection(ICE);
  for (const track of stream.getTracks()) pc.addTrack(track, stream);
  pc.onicecandidate = (e) => { if (e.candidate) ws?.send(JSON.stringify({ kind: 'ice', candidate: e.candidate })); };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'connected') status(`🔴 CAM ${mySlot} ap voye videyo nan estidyo a`, 'ok');
  };
  await pc.setRemoteDescription(sdp);
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);
  ws.send(JSON.stringify({ kind: 'answer', sdp: pc.localDescription }));
}

async function handleControl(msg) {
  const track = stream?.getVideoTracks()[0];
  if (msg.action === 'zoom' && track) {
    const caps = track.getCapabilities?.() || {};
    if (caps.zoom) {
      const cur = track.getSettings().zoom || caps.zoom.min;
      const next = Math.min(caps.zoom.max, Math.max(caps.zoom.min, cur + (msg.delta || 0)));
      $('zoomRange').value = next; await applyZoom(next);
    }
  } else if (msg.action === 'flash') setTorch(!!msg.on);
  else if (msg.action === 'focus' && track) {
    try { await track.applyConstraints({ advanced: [{ focusMode: msg.mode || 'continuous' }] }); } catch {}
  } else if (msg.action === 'activate' && track) track.enabled = true;
  else if (msg.action === 'deactivate' && track) track.enabled = false;
  else if (msg.action === 'switch') $('switchBtn').click();
}

$('startBtn').onclick = async () => {
  if (!$('roomCode').value.trim()) { status('Mete kòd chanm nan anvan', 'warn'); return; }
  try {
    stream = await getStream();
  } catch (e) {
    status('⚠️ Pa ka louvri kamera a: ' + e.message + ' (HTTPS obligatwa sou telefòn)', 'err');
    return;
  }
  $('preview').srcObject = stream;
  $('startBtn').disabled = true; $('stopBtn').disabled = false;
  setupZoom();
  status('Ap konekte…');
  connectWs();
};

function stopAll(notify = true) {
  clearTimeout(reconnectTimer);
  if (pc) { pc.close(); pc = null; }
  if (ws) { ws.onclose = null; ws.close(); ws = null; }
  if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
  $('preview').srcObject = null;
  $('startBtn').disabled = false; $('stopBtn').disabled = true;
  mySlot = 0;
  if (notify) status('Kanpe');
}
$('stopBtn').onclick = () => stopAll(true);

$('switchBtn').onclick = async () => {
  if (!stream) return;
  facing = facing === 'environment' ? 'user' : 'environment';
  const old = stream;
  try {
    stream = await getStream();
  } catch { facing = facing === 'environment' ? 'user' : 'environment'; return; }
  $('preview').srcObject = stream;
  old.getTracks().forEach(t => t.stop());
  setupZoom();
  if (pc) { // ranplase tras yo san rekonekte
    const senders = pc.getSenders();
    for (const track of stream.getTracks()) {
      const sender = senders.find(s => s.track && s.track.kind === track.kind);
      if (sender) await sender.replaceTrack(track);
    }
  }
  ws?.send(JSON.stringify({ kind: 'meta', meta: { facing } }));
};

$('muteBtn').onclick = () => {
  const audio = stream?.getAudioTracks()[0];
  if (!audio) return;
  audio.enabled = !audio.enabled;
  $('muteBtn').textContent = audio.enabled ? '🎙️ Son: ON' : '🔇 Son: OFF';
};
