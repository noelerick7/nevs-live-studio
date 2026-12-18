'use strict';
/* NEVS LIVE STUDIO — estidyo (Faz 1) */
const $ = (id) => document.getElementById(id);
const TRANSITIONS = ['cut', 'fade', 'wipe', 'fly', 'zoom', 'dissolve', 'slide', 'push', 'blur', 'stinger'];
let ftbOn = false, ftbLevel = 0; // Fade To Black
const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

const slots = new Map(); // 1..10 -> {stream, pc, online, name, local, active}
let ws = null, roomCode = '';
let previewSlot = 0, programSlot = 0;
let transition = null; // {from,to,type,start,dur}
let recorder = null; // deklare bonè pou endikatè sous son an
let currentTransition = 'fade';

function toast(text, ms = 4200) {
  document.querySelector('.toast')?.remove();
  const el = document.createElement('div');
  el.className = 'toast'; el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), ms);
}

// ---------- Grille 10 kamera ----------
const grid = $('camGrid');
const CAM_COLORS = ['#22c55e','#3b82f6','#f59e0b','#ec4899','#a855f7','#06b6d4','#f97316','#84cc16','#e5342d','#eab308'];
for (let i = 1; i <= 10; i++) {
  slots.set(i, { stream: null, pc: null, online: false, name: '', local: false, active: true });
  grid.insertAdjacentHTML('beforeend', `
  <div class="cam" id="cam-${i}" style="--cam-color:${CAM_COLORS[i-1]}">
    <div class="cam-head"><span><span class="cam-num">${i}</span><span class="dot"></span>Camera ${i}</span><span class="small cam-name" id="cam-name-${i}">—</span></div>
    <span class="tag pv">PREVIEW</span><span class="tag pg">PROGRAM</span>
    <video id="video-${i}" autoplay muted playsinline></video>
    <div class="cam-tools">
      <button class="qp" data-act="quickplay" data-slot="${i}">Quick Play</button>
      <button class="cutb" data-act="cut" data-slot="${i}">Cut</button>
      <button class="audiob" data-act="audio" data-slot="${i}" title="Son kamera sa a (mute/unmute)">Audio</button>
      <button data-act="select" data-slot="${i}">SELECT</button>
      <button data-act="take" data-slot="${i}">TAKE</button>
      <button data-act="zoom-out" data-slot="${i}" title="Zoom out">−</button>
      <button data-act="zoom-in" data-slot="${i}" title="Zoom in">＋</button>
      <button data-act="focus" data-slot="${i}">FOCUS</button>
      <button data-act="flash" data-slot="${i}">FLASH</button>
      <button data-act="toggle" data-slot="${i}">ACTIVATE</button>
      <button data-act="kick" data-slot="${i}" title="Dekonekte">✕</button>
    </div>
  </div>`);
  $('localSlot').insertAdjacentHTML('beforeend', `<option value="${i}">CAM ${i}</option>`);
}
const videoOf = (slot) => $('video-' + slot);

function refreshCamUi() {
  for (let i = 1; i <= 10; i++) {
    const s = slots.get(i), el = $('cam-' + i);
    el.classList.toggle('online', !!(s.online || s.local));
    el.classList.toggle('preview', previewSlot === i);
    el.classList.toggle('program', programSlot === i);
    $('cam-name-' + i).textContent = s.name || (s.local ? 'Lokal' : '—');
  }
  $('previewLabel').textContent = previewSlot ? `Preview: CAM ${previewSlot}` : 'Okenn kamera chwazi';
  $('programLabel').textContent = programSlot ? `CAM ${programSlot}` : '—';
  const dockLabel = $('programDockLabel');
  if (dockLabel) dockLabel.textContent = programSlot ? `Camera ${programSlot}` : '—';
  const stats = $('statusStats');
  if (stats) stats.textContent = `${canvas.height}p30 · Preview ${previewSlot ? 'CAM ' + previewSlot : '—'} · Program ${programSlot ? 'CAM ' + programSlot : '—'} · Son: ${AUDIO_MODES[audioMode()]}`;
}

grid.addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const slot = Number(btn.dataset.slot), act = btn.dataset.act, s = slots.get(slot);
  if (act === 'select') selectPreview(slot);
  else if (act === 'quickplay' || act === 'take') { selectPreview(slot, true); takeToProgram(); }
  else if (act === 'cut') { selectPreview(slot, true); takeToProgram('cut'); }
  else if (act === 'audio') {
    ensureAudio();
    const m = mixer.get('cam' + slot);
    if (m) { m.mute = !m.mute; btn.classList.toggle('on', m.mute); applyMixer(); toast(m.mute ? `🔇 Son CAM ${slot} koupe` : `🔊 Son CAM ${slot} aktive`); }
  }
  else if (act === 'zoom-in') cameraControl(slot, { action: 'zoom', delta: 0.5 });
  else if (act === 'zoom-out') cameraControl(slot, { action: 'zoom', delta: -0.5 });
  else if (act === 'focus') cameraControl(slot, { action: 'focus', mode: 'continuous' });
  else if (act === 'flash') { s.flash = !s.flash; cameraControl(slot, { action: 'flash', on: s.flash }); }
  else if (act === 'toggle') {
    s.active = !s.active;
    btn.textContent = s.active ? 'ACTIVATE' : 'DEACTIVATE';
    cameraControl(slot, { action: s.active ? 'activate' : 'deactivate' });
    if (s.local && s.stream) s.stream.getVideoTracks().forEach(t => t.enabled = s.active);
  } else if (act === 'kick') {
    if (s.local) detachSlot(slot);
    else wsSend({ kind: 'kick', slot });
  }
});

async function cameraControl(slot, ctrl) {
  const s = slots.get(slot);
  if (s.local && s.stream) {
    const track = s.stream.getVideoTracks()[0];
    const caps = track?.getCapabilities?.() || {};
    try {
      if (ctrl.action === 'zoom' && caps.zoom) {
        const cur = track.getSettings().zoom || caps.zoom.min;
        await track.applyConstraints({ advanced: [{ zoom: Math.min(caps.zoom.max, Math.max(caps.zoom.min, cur + ctrl.delta)) }] });
      } else if (ctrl.action === 'flash' && caps.torch) await track.applyConstraints({ advanced: [{ torch: ctrl.on }] });
      else if (ctrl.action === 'focus') await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] });
    } catch {}
    return;
  }
  wsSend({ kind: 'control', slot, ...ctrl });
}

function selectPreview(slot, silent = false) {
  previewSlot = slot;
  const s = slots.get(slot);
  $('previewVideo').srcObject = s.stream || null;
  refreshCamUi();
  if (!silent && $('autoTake').checked && slot !== programSlot) takeToProgram();
}

// ---------- Transition / compositing program ----------
const transGrid = $('transGrid');
for (const t of TRANSITIONS) {
  const b = document.createElement('button');
  b.textContent = t === 'fly' ? 'Fly' : t.charAt(0).toUpperCase() + t.slice(1); b.dataset.trans = t;
  if (t === currentTransition) b.classList.add('active');
  b.onclick = () => {
    currentTransition = t;
    transGrid.querySelectorAll('button').forEach(x => x.classList.toggle('active', x.dataset.trans === t));
  };
  transGrid.appendChild(b);
}
$('transDur').oninput = (e) => $('transDurLabel').textContent = e.target.value;

function takeToProgram(type = currentTransition) {
  if (!previewSlot) return toast('Chwazi yon kamera an preview anvan.');
  if (!slots.get(previewSlot).stream) return toast(`CAM ${previewSlot} pa gen videyo ankò.`);
  const from = programSlot, to = previewSlot;
  if (from === to || type === 'cut' || !from) {
    programSlot = to; transition = null;
  } else {
    transition = { from, to, type, start: performance.now(), dur: Number($('transDur').value) };
    programSlot = to;
  }
  refreshCamUi();
}
$('takeBtn').onclick = () => takeToProgram();
$('cutBtn').onclick = () => takeToProgram('cut');

const canvas = $('programCanvas'), ctx2d = canvas.getContext('2d');
function drawCover(video, alpha = 1, dx = 0, scale = 1, blurPx = 0, clip = null) {
  if (!video || video.readyState < 2 || !video.videoWidth) return false;
  const W = canvas.width, H = canvas.height;
  const s = Math.max(W / video.videoWidth, H / video.videoHeight) * scale;
  const w = video.videoWidth * s, h = video.videoHeight * s;
  ctx2d.save();
  if (clip) { ctx2d.beginPath(); ctx2d.rect(clip.x, clip.y, clip.w, clip.h); ctx2d.clip(); }
  ctx2d.globalAlpha = alpha;
  ctx2d.filter = blurPx ? `blur(${blurPx}px)` : 'none';
  ctx2d.drawImage(video, (W - w) / 2 + dx, (H - h) / 2, w, h);
  ctx2d.restore();
  return true;
}
function drawPlaceholder(text) {
  ctx2d.fillStyle = '#05070a'; ctx2d.fillRect(0, 0, canvas.width, canvas.height);
  ctx2d.fillStyle = '#9aa3af'; ctx2d.font = `600 ${Math.round(canvas.height / 22)}px system-ui`;
  ctx2d.textAlign = 'center'; ctx2d.fillText(text, canvas.width / 2, canvas.height / 2);
}
function renderLoop(now) {
  requestAnimationFrame(renderLoop);
  const W = canvas.width, H = canvas.height;
  ctx2d.filter = 'none'; ctx2d.globalAlpha = 1;
  ftbLevel += ((ftbOn ? 1 : 0) - ftbLevel) * 0.12;
  if (transition) {
    const p = Math.min(1, (now - transition.start) / transition.dur);
    const fromV = videoOf(transition.from), toV = videoOf(transition.to);
    ctx2d.fillStyle = '#000'; ctx2d.fillRect(0, 0, W, H);
    switch (transition.type) {
      case 'fade':
        drawCover(fromV, 1 - p); drawCover(toV, p); break;
      case 'dissolve': // dissolve = fade ak ti grain (senp, san blokaj)
        drawCover(fromV, 1); drawCover(toV, p * p); break;
      case 'wipe':
        drawCover(fromV); drawCover(toV, 1, 0, 1, 0, { x: 0, y: 0, w: W * p, h: H }); break;
      case 'slide':
      case 'fly':
        drawCover(fromV); drawCover(toV, 1, W * (1 - p)); break;
      case 'push':
        drawCover(fromV, 1, -W * p); drawCover(toV, 1, W * (1 - p)); break;
      case 'zoom':
        drawCover(fromV, 1 - p, 0, 1 + p * 0.6); drawCover(toV, p, 0, 0.7 + p * 0.3); break;
      case 'blur':
        drawCover(fromV, 1 - p, 0, 1, p * 24); drawCover(toV, p, 0, 1, (1 - p) * 24); break;
      case 'stinger': {
        // Bann koulè ki bale ekran an, chanjman nan mitan
        if (p < 0.5) drawCover(fromV); else drawCover(toV);
        const x = W * (p * 1.4 - 0.2);
        const grad = ctx2d.createLinearGradient(x - W * 0.25, 0, x, 0);
        grad.addColorStop(0, 'rgba(59,130,246,0)');
        grad.addColorStop(0.7, '#3b82f6'); grad.addColorStop(1, '#e5342d');
        ctx2d.fillStyle = grad; ctx2d.fillRect(x - W * 0.25, 0, W * 0.25, H);
        ctx2d.fillStyle = '#fff'; ctx2d.font = `800 ${Math.round(H / 14)}px system-ui`; ctx2d.textAlign = 'center';
        if (p > 0.25 && p < 0.75) ctx2d.fillText('NEVS LIVE', W / 2, H / 2);
        break;
      }
      default: drawCover(toV);
    }
    if (p >= 1) transition = null;
    if (ftbLevel > 0.01) { ctx2d.globalAlpha = ftbLevel; ctx2d.fillStyle = '#000'; ctx2d.fillRect(0, 0, W, H); ctx2d.globalAlpha = 1; }
    return;
  }
  if (programSlot && drawCover(videoOf(programSlot))) {
    if (ftbLevel > 0.01) { ctx2d.globalAlpha = ftbLevel; ctx2d.fillStyle = '#000'; ctx2d.fillRect(0, 0, W, H); ctx2d.globalAlpha = 1; }
    return;
  }
  drawPlaceholder(programSlot ? `CAM ${programSlot} — ap tann videyo…` : 'NEVS LIVE STUDIO — chwazi yon kamera, peze TAKE');
}
requestAnimationFrame(renderLoop);

// ---------- Audio: SON MIXER DIRECT + mixer kamera (WebAudio) ----------
// Graf son program nan:
//   CAM 1-10 -> camBus -> camModeGain --\
//                                          -> programGain (MASTER) -> recAudioDest (anrejistreman / program stream LIVE)
//   MIXER USB -> mixerGain -> mixerAnalyser -> mixerDelay -> mixerModeGain --/
//                                          programGain -> monitorGain -> oparlè/kas (monitor, reglabl)
// Mòd la (mixer-only / mixer-cameras / cameras-only) kontwole camModeGain ak mixerModeGain.
let audioCtx = null, masterGain = null, masterAnalyser = null, recAudioDest = null;
let camBus = null, camModeGain = null, mixerModeGain = null, monitorGain = null, recGain = null;
let mixerInputGain = null, mixerAnalyser = null, mixerDelayNode = null;
let mixerStream = null, mixerSource = null, mixerConnected = false;
const AUDIO_MODES = {
  'cameras-only': '🎥 Son Kamera',
  'mixer-only': '🎚 Son Mixer Dirèk',
  'mixer-cameras': '🎚+🎥 Mixer+Kamera',
};
const mixer = new Map(); // key 'cam1'..'cam10' -> {gain, analyser, source, mute, solo, vol}
function ensureAudio() {
  if (audioCtx) { if (audioCtx.state === 'suspended') audioCtx.resume(); return; }
  try { audioCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 48000 }); }
  catch { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }
  masterGain = audioCtx.createGain(); // MASTER program
  masterAnalyser = audioCtx.createAnalyser(); masterAnalyser.fftSize = 512;
  recAudioDest = audioCtx.createMediaStreamDestination();
  monitorGain = audioCtx.createGain();
  monitorGain.gain.value = $('monitorToggle').checked ? 1 : 0;
  recGain = audioCtx.createGain(); // fader Recording la
  recGain.gain.value = Number($('recVol')?.value) || 1;
  masterGain.connect(masterAnalyser);
  masterGain.connect(recGain);
  recGain.connect(recAudioDest);             // <- son program nan pou anrejistreman / LIVE
  masterGain.connect(monitorGain);
  monitorGain.connect(audioCtx.destination); // <- monitor sèlman (kas/oparlè)
  camBus = audioCtx.createGain();
  camModeGain = audioCtx.createGain();
  camBus.connect(camModeGain); camModeGain.connect(masterGain);
  mixerInputGain = audioCtx.createGain();
  mixerInputGain.gain.value = Number($('mixerGain').value) || 1;
  mixerAnalyser = audioCtx.createAnalyser(); mixerAnalyser.fftSize = 512;
  mixerDelayNode = audioCtx.createDelay(2);
  mixerDelayNode.delayTime.value = (Number($('mixerDelay').value) || 0) / 1000;
  mixerModeGain = audioCtx.createGain();
  mixerInputGain.connect(mixerAnalyser);
  mixerAnalyser.connect(mixerDelayNode);
  mixerDelayNode.connect(mixerModeGain);
  mixerModeGain.connect(masterGain);
  applyAudioRouting();
  requestAnimationFrame(meterLoop);
}
function audioMode() {
  return document.querySelector('input[name="audioMode"]:checked')?.value || 'mixer-cameras';
}
function setAudioMode(mode) {
  const radio = document.querySelector(`input[name="audioMode"][value="${mode}"]`);
  if (radio) radio.checked = true;
  const sel = $('audioModeSelect');
  if (sel) sel.value = mode;
  applyAudioRouting();
}
function applyAudioRouting() {
  const mode = audioMode();
  if (audioCtx && camModeGain && mixerModeGain) {
    const t = audioCtx.currentTime;
    camModeGain.gain.setTargetAtTime(mode === 'mixer-only' ? 0 : 1, t, 0.03);
    mixerModeGain.gain.setTargetAtTime(mode === 'cameras-only' ? 0 : 1, t, 0.03);
  }
  updateAudioSourceIndicator();
}
function updateAudioSourceIndicator() {
  const mode = audioMode();
  const recording = !!(recorder && recorder.state !== 'inactive');
  let text = `🎚 Sous son anrejistreman an: ${AUDIO_MODES[mode]}`;
  if (mode !== 'cameras-only' && !mixerConnected) {
    text += ' — ⚠️ MIXER PA KONEKTE: konekte mixer a nan panèl SON MIXER DIRECT la, sinon pati mixer a ap silans.';
  }
  if (recording) text = '🔴 AP ANREJISTRE — ' + text;
  document.querySelectorAll('.audio-source-indicator').forEach(el => el.textContent = text);
  const badge = $('audioSourceBadge');
  badge.textContent = (recording ? '🔴 REC · ' : '') + 'SON: ' + AUDIO_MODES[mode].replace(/^[^A-Za-zÀ-ÿ]+/, '');
  badge.classList.toggle('rec', recording);
  const status = $('mixerStatus');
  status.classList.toggle('ok', mixerConnected && !recording);
  status.classList.toggle('rec', mixerConnected && recording);
}
document.querySelectorAll('input[name="audioMode"]').forEach(r =>
  r.addEventListener('change', () => { ensureAudio(); setAudioMode(r.value); saveSettings(); }));
$('audioModeSelect').addEventListener('change', (e) => {
  ensureAudio(); setAudioMode(e.target.value); saveSettings();
  toast(`🎧 Sous son an: ${AUDIO_MODES[e.target.value]}`);
});

// --- Koneksyon mixer / USB audio interface ---
async function connectMixer() {
  ensureAudio();
  try {
    const deviceId = $('mixerDevice').value;
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        deviceId: deviceId ? { exact: deviceId } : undefined,
        echoCancellation: false, noiseSuppression: false, autoGainControl: false,
        sampleRate: { ideal: 48000 }, channelCount: { ideal: 2 },
      },
    });
    disconnectMixer(true);
    mixerStream = stream;
    mixerSource = audioCtx.createMediaStreamSource(stream);
    mixerSource.connect(mixerInputGain);
    mixerConnected = true;
    const track = stream.getAudioTracks()[0];
    const settings = track?.getSettings?.() || {};
    $('mixerStatus').textContent = '✅ Mixer konekte — son an ap antre nan program nan';
    $('mixerDeviceInfo').textContent =
      `${track?.label || 'Mixer / USB audio'}${settings.sampleRate ? ' · ' + settings.sampleRate + ' Hz' : ''}${settings.channelCount ? ' · ' + settings.channelCount + ' kanal' : ''}`;
    $('disconnectMixerBtn').disabled = false;
    track?.addEventListener('ended', () => {
      mixerConnected = false;
      $('mixerStatus').textContent = '⚠️ Mixer dekonekte (aparèy la disparèt)';
      $('disconnectMixerBtn').disabled = true;
      updateAudioSourceIndicator();
    });
    refreshDevices(); // non aparèy yo parèt apre pèmisyon an
    updateAudioSourceIndicator();
    toast('🎚 Mixer konekte: son mixer a ap antre dirèk nan anrejistreman an.');
  } catch (e) {
    toast('⚠️ Pa ka louvri mixer a: ' + e.message + ' — verifye kab USB a ak pèmisyon mikwo a.', 6000);
  }
}
function disconnectMixer(silent = false) {
  if (mixerSource) { try { mixerSource.disconnect(); } catch {} mixerSource = null; }
  if (mixerStream) { mixerStream.getTracks().forEach(t => t.stop()); mixerStream = null; }
  const was = mixerConnected;
  mixerConnected = false;
  $('disconnectMixerBtn').disabled = true;
  if (!silent) {
    $('mixerStatus').textContent = 'Mixer pa konekte';
    $('mixerDeviceInfo').textContent = '';
    if (was) toast('Mixer dekonekte.');
  }
  updateAudioSourceIndicator();
}
$('connectMixerBtn').onclick = connectMixer;
$('disconnectMixerBtn').onclick = () => disconnectMixer();
$('refreshMixerBtn').onclick = async () => {
  try { const t = await navigator.mediaDevices.getUserMedia({ audio: true }); t.getTracks().forEach(x => x.stop()); } catch {}
  refreshDevices();
};
$('activateMixerDirectBtn').onclick = async () => {
  setAudioMode('mixer-only');
  saveSettings();
  if (!mixerConnected) await connectMixer();
  toast('🎚 Son Mixer Dirèk aktive: se son mixer a sèlman k ap anrejistre.');
};
$('mixerGain').oninput = (e) => {
  $('mixerGainLabel').textContent = Math.round(Number(e.target.value) * 100);
  ensureAudio();
  if (mixerInputGain) mixerInputGain.gain.setTargetAtTime(Number(e.target.value), audioCtx.currentTime, 0.03);
};
$('mixerDelay').oninput = (e) => {
  $('mixerDelayLabel').textContent = e.target.value;
  ensureAudio();
  if (mixerDelayNode) mixerDelayNode.delayTime.setTargetAtTime(Number(e.target.value) / 1000, audioCtx.currentTime, 0.03);
};
$('monitorToggle').onchange = (e) => {
  ensureAudio();
  if (monitorGain) monitorGain.gain.setTargetAtTime(e.target.checked ? 1 : 0, audioCtx.currentTime, 0.03);
  toast(e.target.checked
    ? '🔊 Monitor aktive — itilize kas pou evite feedback.'
    : '🔇 Monitor koupe — anrejistreman an ap resevwa son mixer a kanmenm.');
  saveSettings();
};
$('testToneBtn').onclick = () => {
  ensureAudio();
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.frequency.value = 440;
  g.gain.setValueAtTime(0, audioCtx.currentTime);
  g.gain.linearRampToValueAtTime(0.15, audioCtx.currentTime + 0.05);
  g.gain.setValueAtTime(0.15, audioCtx.currentTime + 0.75);
  g.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.9);
  osc.connect(g); g.connect(masterGain); // pase nan menm chèn program nan ak anrejistreman an
  osc.start(); osc.stop(audioCtx.currentTime + 0.95);
  toast('🔊 Ton tès 440 Hz — si w tande l epi mèt MASTER a bouje, chèn son program nan mache.');
};

// --- Mixer son kamera yo ---
function mixerRow(key, label) {
  const wrap = document.createElement('div');
  wrap.className = 'fader';
  wrap.innerHTML = `<b>${label}</b>
    <div class="vmeter"><i id="meter-${key}"></i></div>
    <input type="range" class="vfader" orient="vertical" min="0" max="1.5" step="0.01" value="1" data-vol="${key}">
    <button class="m-btn" data-mute="${key}" title="Mute">M</button>
    <button class="s-btn" data-solo="${key}" title="Solo">S</button>`;
  $('mixerRows').appendChild(wrap);
  mixer.set(key, { gain: null, analyser: null, source: null, mute: false, solo: false, vol: 1 });
}
for (let i = 1; i <= 10; i++) mixerRow('cam' + i, i + ' Camera ' + i);

function applyMixer() {
  const anySolo = [...mixer.values()].some(m => m.solo);
  for (const m of mixer.values()) {
    if (m.gain) m.gain.gain.value = (m.mute || (anySolo && !m.solo)) ? 0 : m.vol;
  }
}
$('mixerRows').addEventListener('input', (e) => {
  const key = e.target.dataset.vol; if (!key) return;
  ensureAudio(); mixer.get(key).vol = Number(e.target.value); applyMixer();
});
$('mixerRows').addEventListener('click', (e) => {
  const muteKey = e.target.dataset.mute, soloKey = e.target.dataset.solo;
  if (muteKey) { const m = mixer.get(muteKey); m.mute = !m.mute; e.target.classList.toggle('active', m.mute); }
  if (soloKey) { const m = mixer.get(soloKey); m.solo = !m.solo; e.target.classList.toggle('active', m.solo); }
  applyMixer();
});
$('masterVol').oninput = (e) => { ensureAudio(); if (masterGain) masterGain.gain.value = Number(e.target.value); };

function attachAudio(key, stream) {
  if (!stream || !stream.getAudioTracks().length || !mixer.has(key)) return;
  ensureAudio();
  const m = mixer.get(key);
  if (m.source) { try { m.source.disconnect(); } catch {} }
  m.source = audioCtx.createMediaStreamSource(stream);
  m.gain = audioCtx.createGain(); m.gain.gain.value = m.vol;
  m.analyser = audioCtx.createAnalyser(); m.analyser.fftSize = 512;
  m.source.connect(m.gain); m.gain.connect(m.analyser); m.analyser.connect(camBus);
  applyMixer();
}
function levelOf(analyser) {
  if (!analyser) return 0;
  const data = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteTimeDomainData(data);
  let peak = 0;
  for (const v of data) peak = Math.max(peak, Math.abs(v - 128) / 128);
  return peak;
}
function meterLoop() {
  requestAnimationFrame(meterLoop);
  for (const [key, m] of mixer) {
    const el = $('meter-' + key);
    if (el) el.style.height = Math.round(levelOf(m.analyser) * 100) + '%';
  }
  $('masterMeter').style.height = Math.round(levelOf(masterAnalyser) * 100) + '%';
  const recMeter = $('recMeter');
  if (recMeter) recMeter.style.height = Math.round(levelOf(masterAnalyser) * (recGain ? recGain.gain.value : 1) * 100) + '%';
  $('mixerMeter').style.width = Math.round(levelOf(mixerAnalyser) * 100) + '%';
}
document.addEventListener('pointerdown', ensureAudio, { once: true });

// Program stream la (videyo canvas + son program nan) — anrejistreman an itilize l,
// epi relay RTMP Faz 2 a ap itilize menm stream la (son mixer a ladan l deja).
function buildProgramStream(fps = 30) {
  ensureAudio();
  applyAudioRouting();
  const stream = canvas.captureStream(fps);
  const audioTracks = recAudioDest ? recAudioDest.stream.getAudioTracks() : [];
  audioTracks.forEach(t => stream.addTrack(t));
  return stream;
}
window.NEVS_PROGRAM_STREAM = buildProgramStream;
window.NEVS_AUDIO_MODE = audioMode;

// ---------- Koneksyon chanm / WebRTC ----------
function wsSend(obj) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); }
$('genRoomBtn').onclick = () => {
  $('roomCode').value = 'NEVS' + Math.random().toString(36).slice(2, 6).toUpperCase();
};
function updateCamLink() {
  const url = `${location.origin}/camera.html${roomCode ? '?room=' + encodeURIComponent(roomCode) : ''}`;
  $('camLink').textContent = url;
  const tether = $('tetherCamLink'); if (tether) tether.textContent = url;
  return url;
}
$('copyCamLinkBtn').onclick = async () => {
  try { await navigator.clipboard.writeText(updateCamLink()); toast('Lyen kamera kopye.'); } catch { toast(updateCamLink()); }
};

$('connectBtn').onclick = () => {
  roomCode = $('roomCode').value.trim().toUpperCase();
  if (roomCode.length < 4) return toast('Mete yon kòd chanm (omwen 4 karaktè).');
  ensureAudio();
  if (ws) ws.close();
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(`${proto}://${location.host}/ws`);
  ws.onopen = () => wsSend({ kind: 'join', role: 'studio', room: roomCode, name: 'NEVS LIVE STUDIO' });
  ws.onclose = () => { $('connBadge').textContent = 'Dekonekte'; $('connBadge').className = 'badge'; };
  ws.onmessage = async (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.kind === 'joined') {
      $('connBadge').textContent = 'Konekte'; $('connBadge').className = 'badge ok';
      $('roomLabel').textContent = roomCode; updateCamLink();
      toast(`Estidyo konekte nan chanm ${roomCode}. Telefòn yo ka antre kòm CAM 1-10.`);
    } else if (msg.kind === 'error') toast('⚠️ ' + (msg.message || msg.error));
    else if (msg.kind === 'roster') {
      for (let i = 1; i <= 10; i++) {
        const found = msg.cameras.find(c => c.slot === i);
        const s = slots.get(i);
        if (!s.local) { s.online = !!found; s.name = found ? found.name : ''; }
      }
      refreshCamUi();
    } else if (msg.kind === 'camera-online') {
      toast(`CAM ${msg.slot} konekte${msg.name ? ' (' + msg.name + ')' : ''}`);
      await startPeer(msg.slot);
    } else if (msg.kind === 'camera-offline') {
      detachSlot(msg.slot, true);
      toast(`CAM ${msg.slot} dekonekte`);
    } else if (msg.kind === 'answer') {
      const s = slots.get(msg.slot);
      if (s?.pc) { try { await s.pc.setRemoteDescription(msg.sdp); } catch {} }
    } else if (msg.kind === 'ice') {
      const s = slots.get(msg.slot);
      if (s?.pc && msg.candidate) { try { await s.pc.addIceCandidate(msg.candidate); } catch {} }
    }
  };
};

async function startPeer(slot) {
  const s = slots.get(slot);
  if (s.pc) s.pc.close();
  const pc = new RTCPeerConnection(ICE);
  s.pc = pc;
  pc.addTransceiver('video', { direction: 'recvonly' });
  pc.addTransceiver('audio', { direction: 'recvonly' });
  pc.ontrack = (e) => {
    const stream = e.streams[0] || new MediaStream([e.track]);
    s.stream = stream;
    videoOf(slot).srcObject = stream;
    attachAudio('cam' + slot, stream);
    if (previewSlot === slot) $('previewVideo').srcObject = stream;
    refreshCamUi();
  };
  pc.onicecandidate = (e) => { if (e.candidate) wsSend({ kind: 'ice', slot, candidate: e.candidate }); };
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  wsSend({ kind: 'offer', slot, sdp: pc.localDescription });
}

function detachSlot(slot, keepName = false) {
  const s = slots.get(slot);
  if (s.pc) { s.pc.close(); s.pc = null; }
  if (s.local && s.stream) s.stream.getTracks().forEach(t => t.stop());
  s.stream = null; s.online = false; s.local = false;
  if (!keepName) s.name = '';
  videoOf(slot).srcObject = null;
  if (previewSlot === slot) $('previewVideo').srcObject = null;
  refreshCamUi();
}

// ---------- Kamera telefòn pa kab USB + webcam / HDMI lokal ----------
// Opsyon 1: Android 14+ "Webcam" USB mode -> telefòn nan parèt kòm aparèy videyo lokal.
// Opsyon 2: USB tethering -> telefòn nan louvri camera.html ak kòd chanm nan (WebRTC).
// Opsyon 3: webcam regilye / kamera USB / bwat capture HDMI -> aparèy videyo lokal.
// Nan tout ka lokal yo, sous la antre nan yon plas CAM 1..10 tankou lòt kamera yo.
let usbMode = 'phone-webcam';
let usbTestStream = null, usbTestDeviceId = '';
let knownVideoDeviceIds = null; // pou detekte nouvo aparèy (telefòn branche)

function classifyVideoDevice(label) {
  const l = String(label || '').toLowerCase();
  if (/android|pixel|galaxy|samsung|iphone|phone|webcam.*(usb|android)|usb.*webcam/.test(l) && !/hdmi|capture/.test(l)) return 'phone-webcam';
  if (/hdmi|capture|cam link|elgato|avermedia|usb3|video capture/.test(l)) return 'hdmi';
  return 'webcam';
}
const USB_KIND_LABEL = { 'phone-webcam': '📱 Telefòn webcam USB', 'webcam': '🎥 Webcam', 'hdmi': '📺 Capture HDMI/USB' };

function setUsbStatus(text, ok = false) {
  const el = $('usbStatus');
  if (el) { el.textContent = text; el.className = 'status-pill' + (ok ? ' ok' : ''); }
}
function updateTetherLink() {
  const el = $('tetherCamLink');
  if (el) el.textContent = updateCamLink();
}

function setUsbMode(mode) {
  usbMode = mode;
  document.querySelectorAll('[data-usb-mode]').forEach(b => b.classList.toggle('active', b.dataset.usbMode === mode));
  $('usbStepsPhoneWebcam').hidden = mode !== 'phone-webcam';
  $('usbStepsTethering').hidden = mode !== 'tethering';
  $('usbStepsWebcam').hidden = mode !== 'webcam';
  if (mode === 'phone-webcam') $('usbSourceKind').value = 'phone-webcam';
  if (mode === 'webcam' && $('usbSourceKind').value === 'phone-webcam') $('usbSourceKind').value = 'webcam';
  if (mode === 'tethering') {
    updateTetherLink();
    setUsbStatus(roomCode ? `Tethering: louvri lyen kamera a sou telefòn nan, kòd chanm ${roomCode}` : 'Tethering: konekte estidyo a ak yon kòd chanm anvan', !!roomCode);
  } else {
    refreshDevices();
  }
}
document.querySelectorAll('[data-usb-mode]').forEach(b => { b.onclick = () => setUsbMode(b.dataset.usbMode); });
$('copyTetherLinkBtn').onclick = async () => {
  try { await navigator.clipboard.writeText(updateCamLink()); toast('Lyen kamera kopye — louvri l sou telefòn nan.'); }
  catch { toast(updateCamLink()); }
};

async function refreshDevices() {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const fill = (sel, kind, label) => {
      const cur = sel.value;
      sel.innerHTML = `<option value="">— ${label} —</option>`;
      devices.filter(d => d.kind === kind).forEach((d, i) => {
        const name = d.label || label + ' ' + (i + 1);
        const tag = kind === 'videoinput' ? USB_KIND_LABEL[classifyVideoDevice(d.label)] + ' — ' : '';
        const opt = document.createElement('option');
        opt.value = d.deviceId; opt.textContent = tag + name;
        sel.appendChild(opt);
      });
      if (cur && ![...sel.options].some(o => o.value === cur)) {
        const opt = document.createElement('option');
        opt.value = cur; opt.textContent = 'Aparèy sove a (branche l, peze Rafrechi)';
        sel.appendChild(opt);
      }
      sel.value = cur;
    };
    fill($('localDevice'), 'videoinput', 'aparèy videyo');
    fill($('mixerDevice'), 'audioinput', 'mixer / USB audio interface');

    const videos = devices.filter(d => d.kind === 'videoinput');
    const list = $('usbDeviceList');
    if (list) {
      list.innerHTML = videos.length
        ? videos.map(d => `<li>${USB_KIND_LABEL[classifyVideoDevice(d.label)]} — <b>${(d.label || 'Aparèy videyo (bay pèmisyon pou wè non an)').replace(/</g, '&lt;')}</b></li>`).join('')
        : '<li>Okenn aparèy videyo wè. Branche telefòn/webcam la, peze Rafrechi, aksepte pèmisyon kamera a.</li>';
    }
    $('usbDeviceCount').textContent = videos.length ? `${videos.length} aparèy videyo wè` : '';
    const phone = videos.find(d => classifyVideoDevice(d.label) === 'phone-webcam');
    if (usbMode !== 'tethering') {
      if (phone) setUsbStatus('✅ Telefòn webcam wè: ' + (phone.label || 'Android Webcam'), true);
      else if (videos.length) setUsbStatus('Aparèy videyo wè — chwazi youn, teste preview a, mete l nan yon plas CAM', true);
      else setUsbStatus('Okenn aparèy videyo — branche kab la, chwazi « Webcam » nan notifikasyon telefòn nan, peze Rafrechi');
    }
    // Detekte nouvo aparèy branche (egz. telefòn nan fèk chwazi Webcam)
    const ids = new Set(videos.map(d => d.deviceId));
    if (knownVideoDeviceIds) {
      const fresh = videos.filter(d => !knownVideoDeviceIds.has(d.deviceId));
      if (fresh.length) {
        toast('🔌 Nouvo aparèy videyo wè: ' + (fresh[0].label || 'aparèy USB') + ' — chwazi l nan lis la.');
        if (!$('localDevice').value) $('localDevice').value = fresh[0].deviceId;
        $('usbSourceKind').value = classifyVideoDevice(fresh[0].label);
      }
    }
    knownVideoDeviceIds = ids;
  } catch (e) { toast('Pa ka liste aparèy: ' + e.message); setUsbStatus('⚠️ Pa ka liste aparèy: ' + e.message); }
}
$('refreshDevicesBtn').onclick = async () => {
  // Pèmisyon anvan pou non aparèy yo parèt
  try { const t = await navigator.mediaDevices.getUserMedia({ video: true, audio: true }); t.getTracks().forEach(x => x.stop()); } catch {}
  await refreshDevices();
  toast('Lis aparèy yo rafrechi.');
};
refreshDevices();
if (navigator.mediaDevices?.addEventListener) navigator.mediaDevices.addEventListener('devicechange', refreshDevices);
$('localDevice').onchange = () => {
  const label = $('localDevice').selectedOptions[0]?.textContent || '';
  $('usbSourceKind').value = classifyVideoDevice(label);
};

function usbErrorHint(e) {
  if (e.name === 'NotAllowedError') return 'Pèmisyon kamera refize — aksepte l nan navigateur a (ikòn kamera nan ba adrès la).';
  if (e.name === 'NotFoundError' || e.name === 'OverconstrainedError') return 'Aparèy la pa wè — verifye kab la (done, pa chaj sèlman), chwazi « Webcam » nan notifikasyon telefòn nan, peze Rafrechi.';
  if (e.name === 'NotReadableError') return 'Aparèy la okipe — yon lòt pwogram (Zoom/OBS/Teams) ka ap itilize l. Fèmen l epi reeseye.';
  return e.message;
}
async function openLocalStream() {
  const [w, h] = $('resSelect').value.split('x').map(Number);
  const deviceId = $('localDevice').value;
  return navigator.mediaDevices.getUserMedia({
    video: { deviceId: deviceId ? { exact: deviceId } : undefined, width: { ideal: w }, height: { ideal: h } },
    audio: $('localAudioToggle').checked,
  });
}
function stopUsbTest() {
  if (usbTestStream) usbTestStream.getTracks().forEach(t => t.stop());
  usbTestStream = null; usbTestDeviceId = '';
  $('usbTestVideo').srcObject = null; $('usbTestVideo').hidden = true;
  $('usbTestInfo').textContent = '';
  $('stopTestBtn').disabled = true;
}
$('testLocalBtn').onclick = async () => {
  stopUsbTest();
  try {
    usbTestStream = await openLocalStream();
    usbTestDeviceId = $('localDevice').value;
    const v = $('usbTestVideo');
    v.srcObject = usbTestStream; v.hidden = false;
    $('stopTestBtn').disabled = false;
    const track = usbTestStream.getVideoTracks()[0];
    const st = track?.getSettings?.() || {};
    $('usbTestInfo').textContent = `👁 Preview tès: ${track?.label || 'aparèy'} — ${st.width || '?'}×${st.height || '?'}${st.frameRate ? ' @ ' + Math.round(st.frameRate) + ' fps' : ''}. Si imaj la bon, chwazi plas CAM la epi peze « Mete nan plas la ».`;
    setUsbStatus('✅ Preview tès la ap mache', true);
    refreshDevices(); // non aparèy yo parèt apre pèmisyon an
  } catch (e) { toast('⚠️ Pa ka teste aparèy la: ' + usbErrorHint(e), 7000); setUsbStatus('⚠️ ' + usbErrorHint(e)); }
};
$('stopTestBtn').onclick = stopUsbTest;

$('addLocalBtn').onclick = async () => {
  const slot = Number($('localSlot').value);
  const kind = $('usbSourceKind').value;
  try {
    // Si preview tès la deja louvri sou menm aparèy la, reitilize stream la (pa re-louvri)
    let stream;
    if (usbTestStream && usbTestDeviceId === $('localDevice').value) {
      stream = usbTestStream; usbTestStream = null; usbTestDeviceId = '';
      $('usbTestVideo').srcObject = null; $('usbTestVideo').hidden = true; $('stopTestBtn').disabled = true;
    } else {
      stopUsbTest();
      stream = await openLocalStream();
    }
    detachSlot(slot);
    const s = slots.get(slot);
    const label = stream.getVideoTracks()[0]?.label || $('localDevice').selectedOptions[0]?.textContent || '';
    s.stream = stream; s.local = true; s.online = true;
    s.name = (USB_KIND_LABEL[kind] || 'Lokal') + (label ? ' · ' + label.slice(0, 28) : '');
    videoOf(slot).srcObject = stream;
    attachAudio('cam' + slot, stream);
    selectPreview(slot, true);
    setUsbStatus(`✅ ${USB_KIND_LABEL[kind]} mete nan CAM ${slot}`, true);
    toast(`✅ ${USB_KIND_LABEL[kind]} mete nan CAM ${slot}.`);
    stream.getVideoTracks()[0]?.addEventListener('ended', () => {
      setUsbStatus(`⚠️ CAM ${slot} dekonekte (kab retire oswa mòd Webcam fèmen sou telefòn nan)`);
      toast(`⚠️ CAM ${slot} dekonekte — verifye kab USB a.`);
    });
  } catch (e) { toast('⚠️ Pa ka louvri aparèy la: ' + usbErrorHint(e), 7000); setUsbStatus('⚠️ ' + usbErrorHint(e)); }
};

// ---------- Anrejistreman ----------
let recChunks = [], recStartedAt = 0, recTimer = null, recPausedTotal = 0, recPauseAt = 0;
function fmtTime(ms) {
  const s = Math.floor(ms / 1000);
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
$('resSelect').onchange = (e) => {
  const [w, h] = e.target.value.split('x').map(Number);
  canvas.width = w; canvas.height = h;
  toast(`Rezolisyon program: ${w}×${h}`);
};
function startRecording() {
  if (recorder && recorder.state !== 'inactive') return;
  ensureAudio();
  const mode = audioMode();
  if (mode !== 'cameras-only' && !mixerConnected) {
    const ok = window.confirm(
      '⚠️ SON MIXER DIRECT: mixer a PA konekte.\n\n' +
      (mode === 'mixer-only'
        ? 'Mòd la se Son Mixer Dirèk: anrejistreman an ap SANS SON si w kontinye.'
        : 'Pati mixer a ap silans nan anrejistreman an.') +
      '\n\nKonekte mixer a nan panèl SON MIXER DIRECT la anvan, oswa peze OK pou anrejistre kanmenm.');
    if (!ok) { $('mixerPanel').scrollIntoView({ behavior: 'smooth' }); return; }
  }
  const stream = buildProgramStream(30);
  if (!stream.getAudioTracks().length) {
    toast('⚠️ Pa gen tras son nan program nan — anrejistreman an ap san son.', 6000);
  }
  const mime = ['video/mp4;codecs=avc1,mp4a', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
    .find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
  recorder = new MediaRecorder(stream, {
    mimeType: mime || undefined,
    videoBitsPerSecond: Math.max(1, Number($('recBitrate').value) || 8) * 1_000_000,
    audioBitsPerSecond: 192_000,
  });
  recChunks = [];
  recorder.ondataavailable = (e) => { if (e.data.size) recChunks.push(e.data); };
  recorder.onstop = () => {
    const type = recorder.mimeType || 'video/webm';
    const ext = type.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(recChunks, { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `NEVS-LIVE-${new Date().toISOString().replace(/[:.]/g, '-')}.${ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    $('recInfo').textContent = `Anrejistreman konsève: ${a.download} (${(blob.size / 1048576).toFixed(1)} MB)`;
    $('recBadge').className = 'badge';
    $('recStartBtn').disabled = false; $('recPauseBtn').disabled = true; $('recStopBtn').disabled = true;
    clearInterval(recTimer); $('recTime').textContent = '00:00';
    updateAudioSourceIndicator();
  };
  recorder.start(1000);
  recStartedAt = Date.now(); recPausedTotal = 0;
  $('recBadge').className = 'badge on';
  $('recStartBtn').disabled = true; $('recPauseBtn').disabled = false; $('recStopBtn').disabled = false;
  $('recPauseBtn').textContent = 'PAUSE';
  clearInterval(recTimer);
  recTimer = setInterval(() => {
    const paused = recorder.state === 'paused' ? Date.now() - recPauseAt : 0;
    $('recTime').textContent = fmtTime(Date.now() - recStartedAt - recPausedTotal - paused);
  }, 500);
  updateAudioSourceIndicator();
  toast(`● Anrejistreman kòmanse — son: ${AUDIO_MODES[audioMode()]}`);
}
function stopRecording() { if (recorder && recorder.state !== 'inactive') recorder.stop(); }
$('recStartBtn').onclick = startRecording;
$('recStopBtn').onclick = stopRecording;
$('recPauseBtn').onclick = () => {
  if (!recorder) return;
  if (recorder.state === 'recording') { recorder.pause(); recPauseAt = Date.now(); $('recPauseBtn').textContent = 'RESUME'; }
  else if (recorder.state === 'paused') { recorder.resume(); recPausedTotal += Date.now() - recPauseAt; $('recPauseBtn').textContent = 'PAUSE'; }
};

// ---------- Difizyon FB/YT/RTMP (Faz 1: paramèt sèlman, onèt) ----------
const SETTINGS_KEY = 'nevs_live_studio_settings_v1';
function saveSettings() {
  const data = {};
  for (const id of ['liveTitle', 'liveDesc', 'fbKey', 'ytKey', 'rtmpUrl', 'rtmpKey', 'streamBitrate', 'recMode', 'resSelect', 'recBitrate', 'mixerGain', 'mixerDelay', 'mixerDevice']) {
    data[id] = $(id).value;
  }
  for (const id of ['destFb', 'destYt', 'destCustom', 'monitorToggle']) data[id] = $(id).checked;
  data.audioMode = audioMode();
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(data));
}
function loadSettings() {
  try {
    const data = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    for (const [id, v] of Object.entries(data)) {
      const el = $(id); if (!el) continue;
      if (el.type === 'checkbox') el.checked = !!v; else el.value = v;
    }
    $('resSelect').dispatchEvent(new Event('change'));
    if (data.audioMode && AUDIO_MODES[data.audioMode]) setAudioMode(data.audioMode);
    $('mixerGainLabel').textContent = Math.round(Number($('mixerGain').value) * 100);
    $('mixerDelayLabel').textContent = $('mixerDelay').value;
  } catch {}
}
document.querySelectorAll('#settingsArea input, #settingsArea textarea, #settingsArea select').forEach(el => el.addEventListener('change', saveSettings));
loadSettings();

let liveOn = false;
$('startLiveBtn').onclick = async () => {
  saveSettings();
  const dests = [];
  if ($('destFb').checked) dests.push('Facebook');
  if ($('destYt').checked) dests.push('YouTube');
  if ($('destCustom').checked) dests.push('RTMP custom');
  if (!dests.length) return toast('Chwazi omwen yon destinasyon (Facebook / YouTube / RTMP).');
  // Mòd LIVE+RECORD: anrejistreman an kòmanse kanmenm, menm si difizyon an poko aktive
  if ($('recMode').value === 'live-record') startRecording();
  try {
    const r = await fetch('/api/rtmp/start', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      // Kle yo PA voye nan Faz 1 — sèlman non destinasyon yo
      body: JSON.stringify({ destinations: dests, title: $('liveTitle').value, bitrateKbps: Number($('streamBitrate').value), audioSource: audioMode(), mixerConnected }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      $('liveInfo').innerHTML = '<span class="warn">⚠️ ' + (data.message || 'Difizyon poko disponib.') + '</span>';
      toast('Difizyon RTMP poko aktive (Faz 2). Anrejistreman an ap mache si mòd LIVE+RECORD chwazi.', 6000);
      return;
    }
    liveOn = true;
    $('liveBadge').className = 'badge on';
    $('startLiveBtn').disabled = true; $('stopLiveBtn').disabled = false;
  } catch (e) {
    $('liveInfo').textContent = 'Erè rezo: ' + e.message;
  }
};
$('stopLiveBtn').onclick = () => {
  liveOn = false;
  $('liveBadge').className = 'badge';
  $('startLiveBtn').disabled = false; $('stopLiveBtn').disabled = true;
  if ($('recMode').value === 'live-record') stopRecording();
};

// ---------- Fenèt PROGRAM mobil (deplase / redimansyone / min / max / fèmen) ----------
const win = $('programWindow');
let drag = null;
$('programHead').addEventListener('pointerdown', (e) => {
  if (e.target.closest('button') || win.classList.contains('maximized')) return;
  const r = win.getBoundingClientRect();
  drag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
  win.style.left = r.left + 'px'; win.style.top = r.top + 'px';
  win.style.right = 'auto'; win.style.bottom = 'auto';
  e.currentTarget.setPointerCapture(e.pointerId);
});
$('programHead').addEventListener('pointermove', (e) => {
  if (!drag) return;
  win.style.left = Math.max(0, Math.min(innerWidth - 120, e.clientX - drag.dx)) + 'px';
  win.style.top = Math.max(0, Math.min(innerHeight - 60, e.clientY - drag.dy)) + 'px';
});
$('programHead').addEventListener('pointerup', () => drag = null);

let resizing = null;
$('resizeHandle').addEventListener('pointerdown', (e) => {
  const r = win.getBoundingClientRect();
  resizing = { x: e.clientX, y: e.clientY, w: r.width };
  e.currentTarget.setPointerCapture(e.pointerId);
  e.preventDefault();
});
$('resizeHandle').addEventListener('pointermove', (e) => {
  if (!resizing) return;
  win.style.width = Math.max(280, Math.min(innerWidth - 16, resizing.w + e.clientX - resizing.x)) + 'px';
});
$('resizeHandle').addEventListener('pointerup', () => resizing = null);

$('winMinBtn').onclick = () => win.classList.toggle('minimized');
$('winMaxBtn').onclick = () => { win.classList.toggle('maximized'); win.classList.remove('minimized'); };
$('winCloseBtn').onclick = () => { win.style.display = 'none'; $('showProgramBtn').hidden = false; };
$('showProgramBtn').onclick = () => { win.style.display = ''; $('showProgramBtn').hidden = true; };

// ---------- Layout tankou foto a: dock/flote, menu, klòk, ba estati ----------
const programDock = $('programDock');
function dockProgram() {
  win.classList.add('docked'); win.classList.remove('floating', 'maximized');
  win.style.left = win.style.top = win.style.right = win.style.bottom = win.style.width = '';
  programDock.appendChild(win);
  win.style.display = ''; $('showProgramBtn').hidden = true;
}
function floatProgram() {
  win.classList.remove('docked'); win.classList.add('floating');
  document.body.appendChild(win);
  win.style.display = ''; $('showProgramBtn').hidden = true;
  toast('Fenèt PROGRAM nan flote: rale tèt li pou deplase l, kwen anba adwat pou redimansyone.');
}
$('winFloatBtn').onclick = () => win.classList.contains('docked') ? floatProgram() : dockProgram();
dockProgram();

$('quickPlayBtn').onclick = () => takeToProgram();
$('ftbBtn').onclick = (e) => {
  ftbOn = !ftbOn;
  e.currentTarget.classList.toggle('on', ftbOn);
  toast(ftbOn ? '⬛ FTB: program nan ap pase an nwa.' : '▶ FTB koupe: program nan retounen.');
};

const showStartedAt = Date.now();
setInterval(() => {
  const now = new Date();
  $('wallClock').textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const s = Math.floor((Date.now() - showStartedAt) / 1000);
  $('showClock').textContent = [s / 3600, s / 60 % 60, s % 60].map(v => String(Math.floor(v)).padStart(2, '0')).join(':');
  $('statusRecTime').textContent = 'REC ' + $('recTime').textContent;
}, 500);

document.querySelector('.menubar').addEventListener('click', (e) => {
  const item = e.target.closest('button[data-menu]')?.dataset.menu;
  if (!item) return;
  if (item === 'settings' || item === 'basic') $('settingsArea').scrollIntoView({ behavior: 'smooth' });
  else if (item === 'save' || item === 'saveas' || item === 'preset') { saveSettings(); toast('💾 Preset / paramèt yo sove sou òdinatè sa a.'); }
  else if (item === 'new') { $('roomCode').value = ''; $('roomCode').focus(); $('adminPanel').scrollIntoView({ behavior: 'smooth' }); }
  else if (item === 'open' || item === 'last') { loadSettings(); toast('📂 Dènye paramèt yo chaje.'); }
  else if (item === 'pause') toast('⏸ Pause Inputs: itilize DEACTIVATE sou chak kamera pou kanpe yon antre.');
});

let masterMuted = false, recMuted = false;
$('masterMuteBtn').onclick = (e) => {
  ensureAudio(); masterMuted = !masterMuted;
  e.currentTarget.classList.toggle('active', masterMuted);
  if (masterGain) masterGain.gain.value = masterMuted ? 0 : Number($('masterVol').value);
};
$('recVol').oninput = (e) => { ensureAudio(); if (recGain && !recMuted) recGain.gain.value = Number(e.target.value); };
$('recMuteBtn').onclick = (e) => {
  ensureAudio(); recMuted = !recMuted;
  e.currentTarget.classList.toggle('active', recMuted);
  if (recGain) recGain.gain.value = recMuted ? 0 : Number($('recVol').value);
  toast(recMuted ? '🔇 Son anrejistreman an koupe (fader Recording).' : '🔊 Son anrejistreman an aktive.');
};

$('statusAddInput').onclick = () => $('localPanel').scrollIntoView({ behavior: 'smooth' });
$('statusRecord').onclick = () => (recorder && recorder.state !== 'inactive') ? stopRecording() : startRecording();
$('statusStream').onclick = () => $('startLiveBtn').click();
$('statusExternal').onclick = () => { floatProgram(); win.classList.add('maximized'); };
$('statusMulti').onclick = () => toast('MultiCorder (anrejistre chak kamera apa): faz apre — kounye a program final la anrejistre ak Record.');
$('statusPlaylist').onclick = () => toast('Playlist: faz apre — kounye a chwazi kamera yo ak Quick Play / Cut.');
$('statusOverlay').onclick = () => { const prev = currentTransition; takeToProgram('stinger'); currentTransition = prev; };

refreshCamUi();
updateCamLink();
updateAudioSourceIndicator();
