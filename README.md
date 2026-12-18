# 🎬 NEVS LIVE STUDIO — Faz 1 (MVP reyèl)

Estidyo pwodiksyon live sou entènèt: yon administratè kontwole jiska **10 kamera**
depi yon gwo entèfas, telefòn Android/iPhone sèvi kòm kamera, ak transition,
mixer son, ak anrejistreman. Sa ki mache nan Faz 1 la se fonksyon reyèl;
sa ki poko la, li make klèman (pa gen fo bouton).

## Kijan pou w kòmanse

```bash
cd nevs-live-studio
npm install
npm start          # http://localhost:8080
```

1. **Estidyo (òdinatè):** louvri `http://localhost:8080`, mete yon kòd chanm
   (egz. `NEVS2026`), peze **Konekte estidyo a**.
2. **Telefòn kamera:** louvri `http://<IP-òdinatè>:8080/camera.html`,
   antre menm kòd la, chwazi plas CAM 1–10 (oswa otomatik), peze
   **Kòmanse kamera a**. Chak telefòn vin yon kamera diferan.
3. Nan estidyo a: **SELECT** mete kamera a an PREVIEW, **TAKE** voye l nan
   PROGRAM ak transition an, **CUT** chanje touswit.

> ⚠️ **HTTPS obligatwa sou telefòn.** Navigateur telefòn yo (Chrome Android,
> Safari iPhone) pa louvri kamera a sou `http://` sof sou `localhost`.
> An pwodiksyon, mete sèvè a dèyè HTTPS (reverse proxy / hosting ak TLS).
> Sou rezo lokal pou tès, ou ka itilize yon tinèl HTTPS oswa sètifika lokal.

## Sa ki mache nan Faz 1

- **10 antre kamera (CAM 1–10)** : telefòn Android/iPhone via navigateur
  (WebRTC), plis sous lokal USB / bwat capture HDMI / webcam via lis aparèy la.
- **Paj kamera telefòn** (`camera.html`) : kamera devan/dèyè, zoom (si telefòn
  nan bay li), flash/torch, focus, son telefòn an opsyon, rezolisyon jiska 4K
  selon kapasite telefòn nan, estati konekte/dekonekte, rekoneksyon otomatik.
- **Preview + Program** : fenèt PROGRAM mobil (deplase, redimansyone,
  minimize, maksimize, fèmen — tankou yon fenèt Word).
- **Transition reyèl** (compositing sou canvas): CUT, FADE, DISSOLVE, WIPE,
  SLIDE, ZOOM, PUSH, BLUR, STINGER — vitès reglabl, manyèl oswa otomatik.
- **Kontwòl chak kamera** : SELECT, TAKE, ZOOM +/−, FOCUS, FLASH,
  ACTIVATE/DEACTIVATE, dekonekte (✕) — kontwòl yo voye bay telefòn nan.
- **Audio mixer** : volim chak CAM + MIC/MIXER (mikwo/mixer USB), MUTE, SOLO,
  MASTER, endikatè nivo son an dirèk.
- **Anrejistreman** : LIVE+RECORD (kòmanse ak LIVE) oswa RECORD ONLY,
  START / PAUSE / RESUME / STOP, rezolisyon 720p–4K, bitrate reglabl;
  fichye a telechaje sou òdinatè a (WebM oswa MP4 selon navigateur a).
- **Panèl administratè** : kòd chanm, lyen kamera, jere koneksyon, paramèt.

## Sa ki POKO aktive (onèt)

- **Facebook / YouTube / RTMP LIVE** : paramèt yo la (tit, deskripsyon, stream
  key, bitrate, multistream), men **difizyon an poko mache** — yon navigateur
  pa ka voye RTMP dirèkteman. Bouton START LIVE la mande sèvè a epi li reponn
  klèman `501` olye l fè fo LIVE. **Faz 2** = relay ffmpeg sou sèvè a ki resevwa
  program stream la epi pouse l an RTMP bay Facebook + YouTube + custom ansanm.
- **App natif Windows / Android / iPhone** : Faz 1 se vèsyon entènèt la
  (estidyo sou òdinatè, kamera sou telefòn via navigateur). App natif yo se
  faz apre (menm pwotokòl siyalizasyon an ka sèvi).
- **Anrejistre chak kamera apa (ISO)** : poko; sèlman program final la.
- **Zoom/focus/flash** depann de sa telefòn/kamera a bay navigateur a aksè.
- **10 kamera 4K an menm tan** depann de òdinatè a ak rezo a; bese rezolisyon
  telefòn yo (720p/1080p) si imaj la bloke.

## Sekirite

- **Kòd chanm nan se kle a.** Nenpòt moun ki gen kòd la ka antre kòm kamera.
  Chwazi yon kòd long, pa pataje l piblikman, chanje l chak emisyon si w vle.
- Yon sèl estidyo pa chanm; administratè a ka dekonekte nenpòt kamera (✕).
- **Stream key yo rete sou òdinatè administratè a** (localStorage navigateur a),
  yo pa voye sou sèvè a nan Faz 1. Pa janm pataje stream key ou.
- Mete sèvè a dèyè HTTPS an pwodiksyon; WebRTC itilize STUN piblik Google
  nan Faz 1 (rezo difisil ka bezwen TURN nan faz apre).

## Estrikti

```
server.js            Sèvè HTTP + WebSocket siyalizasyon (chanm, CAM 1-10)
public/index.html    Entèfas estidyo
public/studio.js     Switcher, transition, mixer, anrejistreman, fenèt mobil
public/camera.html   Paj kamera telefòn (NEVS LIVE CAMERA)
public/camera.js     getUserMedia + WebRTC + kontwòl a distans
public/style.css     Tèm nwa pwofesyonèl
test/smoke.js        Tès HTTP + siyalizasyon
```

## Tès

```bash
npm test
```

## Faz apre yo (plan)

1. **Faz 2 — Difizyon** : relay ffmpeg/RTMP (Facebook + YouTube + custom,
   multistream), kont sante stream la, bitrate adaptatif.
2. **Faz 3 — App natif** : NEVS LIVE CAMERA Android/iPhone, estidyo Windows,
   ISO recording chak kamera, TURN pou rezo difisil, kont administratè ak
   modpas.
