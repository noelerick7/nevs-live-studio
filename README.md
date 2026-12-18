<p align="center"><img src="assets/logo.png" alt="NEVS LIVE STUDIO" width="220"></p>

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
- **🎚 SON MIXER DIRECT** : son k ap soti nan mixer a / USB audio interface la
  antre **dirèk nan anrejistreman videyo a** (epi nan program stream LIVE la
  nan Faz 2). Selektè sous son an se chwa itilizatè a, vizib anvan
  anrejistreman/LIVE : **Son Kamera** / **Son Mixer Dirèk** / **Mixer+Kamera**
  (defo). Gain mixer, mèt nivo, monitor ak avètisman feedback, reta sync
  0–1000 ms, ton tès 440 Hz, endikatè sous son an (badj anlè + nan panèl
  anrejistreman/LIVE, wouj pandan REC).
- **Audio mixer kamera** : volim chak CAM, MUTE, SOLO, MASTER, endikatè nivo
  son an dirèk.
- **Anrejistreman** : LIVE+RECORD (kòmanse ak LIVE) oswa RECORD ONLY,
  START / PAUSE / RESUME / STOP, rezolisyon 720p–4K, bitrate reglabl;
  fichye a telechaje sou òdinatè a (WebM oswa MP4 selon navigateur a).
- **Panèl administratè** : kòd chanm, lyen kamera, jere koneksyon, paramèt.

## 🎚 Konsè: son mixer a dirèk nan anrejistreman an (SON MIXER DIRECT)

Egzanp: w ap filme yon konsè ak kamera yo, men son an dwe soti **dirèk nan
mixer a** (pa nan mikwo kamera yo) epi antre nan videyo w ap anrejistre a.

1. **Konekte mixer a nan òdinatè a** : soti nan mixer a (MAIN OUT / REC OUT /
   AUX) ale nan yon **USB audio interface**, epi interface la nan òdinatè a
   an USB. Si mixer a gen USB dirèk, branche l dirèkteman.
2. Nan estidyo a, panèl **🎚 SON MIXER DIRECT** anlè a: peze **Lis aparèy**,
   chwazi mixer/interface la nan lis la, peze **Konekte mixer a**.
   Estati a dwe vin vèt: « ✅ Mixer konekte ».
3. **Chwazi sous son an** (chwa pa w, anvan w anrejistre):
   - **🎥 Son Kamera** — sèlman son kamera yo;
   - **🎚 Son Mixer Dirèk** — sèlman son mixer a (rekòmande pou konsè);
   - **🎚+🎥 Mixer+Kamera** — tou de ansanm (defo).
   Bouton wouj **AKTIVE SON MIXER DIRECT** la mete l sou Son Mixer Dirèk
   epi konekte mixer a an menm tan. Menm selektè a parèt tou nan panèl
   Anrejistreman an, epi badj anlè a montre sous la tout tan.
4. **Regle nivo a** : mèt mixer a dwe bouje nan vèt/jòn pandan mizik la ap
   jwe, san l pa rete nan wouj (distòsyon). Regle **Gain mixer** a si bezwen.
5. **Monitor** : tande ak **kas (headphones)**. Si w tande nan oparlè epi
   mikwo yo louvri, dekoche **Monitor** pou evite feedback (sifle) —
   anrejistreman an ap resevwa son mixer a kanmenm.
6. **Sync (si bezwen)** : si son an rive anvan imaj la, ogmante **Reta son
   mixer** a (ms) ti pa ti pa. Teste: yon moun frape men l (clap) devan
   kamera a, anrejistre 10 segonn, gade si son an ak imaj la tonbe ansanm.
7. **Teste anvan konsè a** : peze **Teste son (ton 440 Hz)** pou verifye chèn
   son an, epi fè yon ti anrejistreman tès 15 segonn, STOP, epi koute fichye
   a: ou dwe tande son mixer a klè nan videyo a.
8. Peze **● START RECORDING** (oswa LIVE+RECORD): endikatè a vin wouj
   « 🔴 AP ANREJISTRE — Sous son: 🎚 Son Mixer Dirèk ». Si mixer a pa
   konekte epi mòd la mande mixer, app la avèti w anvan l kòmanse.

> Nan Faz 2 (difizyon Facebook/YouTube/RTMP), menm program stream la — videyo
> a ak son sous ou chwazi a — ap ale nan LIVE la, kidonk son mixer a ap pase
> nan LIVE la tou san lòt reglaj.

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


## Entèfas òdinatè a (tankou foto a)
Ba menu anlè (Preset/New/Open/Save/Save As/Last, Pause Inputs/Basic/Settings), **Preview/Multiview agoch** (oranj), kolòn **transition nan mitan** (Quick Play, Cut, Fade, Wipe, Fly, Zoom, FTB, vitès, klòk), **Program adwat** (vèt, STREAM/REC) — fenèt program nan docke nan sèn nan epi bouton ⧉ fè l flote pou deplase/redimansyone/minimize/maksimize. Anba: strip **CAM 1…10** ak nimewo/koulè/Quick Play/Cut/Audio, epi **audio mixer** adwat ak fader Master/Recording/CAM yo, mèt nivo, bouton M/S. Ba estati anba: Add Input, Record, External, Stream, MultiCorder, Playlist, Overlay. Tout fonksyon yo rete: 10 kamera telefòn/USB/HDMI, transition yo, son mixer dirèk (chwa kamera/mixer/tou de), anrejistreman, paramèt RTMP.

## 📱🔌 Kamera telefòn pa kab USB (2yèm opsyon) + webcam

Anplis opsyon Wi-Fi/lyen kamera a, telefòn nan ka branche **dirèk nan
òdinatè a ak kab USB a** (kab la dwe kab **done**, pa kab chaj sèlman —
telefòn nan ap chaje an menm tan). Panèl **📱🔌 Kamera telefòn pa kab USB +
webcam** nan estidyo a gen 3 opsyon:

### 1) Telefòn Android = webcam USB (Android 14+, rekòmande, san entènèt)

1. Branche telefòn nan nan òdinatè a ak kab USB done a, debloke telefòn nan.
2. Telefòn nan voye yon **notifikasyon USB**: rale ba notifikasyon an,
   tape sou li, chwazi **« Webcam »** (« Itilize kòm webcam » / “Use as
   webcam”). Se la ou chwazi kamera telefòn nan.
3. Nan estidyo a, peze **🔄 Rafrechi lis aparèy yo**: telefòn nan parèt
   nan lis la (non telefòn nan oswa « Android Webcam »). App la detekte
   nouvo aparèy branche yo otomatikman tou.
4. Chwazi l, **👁 Teste preview a** (rezolisyon/fps parèt), chwazi plas
   **CAM 1…10** la, **Mete nan plas la**. Telefòn nan vin yon webcam nan
   estidyo a.

Limit onèt: anba Android 14 oswa si manifakti a koupe fonksyon an, opsyon
« Webcam » la pa parèt — itilize opsyon 2 a. Mòd webcam USB a souvan voye
imaj sèlman (san son telefòn); pou son konsè, SON MIXER DIRECT la rete
solusyon an.

### 2) Kab USB + USB tethering (tout telefòn)

1. Branche telefòn nan ak kab USB done a, debloke l.
2. Sou telefòn nan: **Paramèt → Koneksyon → Pwen aksè mobil ak tethering →
   aktive « USB tethering »**. Òdinatè a resevwa entènèt telefòn nan pa kab.
3. Konekte estidyo a ak yon kòd chanm, epi sou telefòn nan louvri lyen
   kamera a (`camera.html`, bouton **Kopye lyen an** nan panèl la), antre
   menm kòd la, chwazi plas CAM la, **Kòmanse kamera a**.
4. Telefòn nan monte nan estidyo a ak imaj + son, epi l ap chaje pa kab la.

Paj kamera a bezwen **HTTPS** (oswa localhost); ak tethering la telefòn nan
itilize pwòp entènèt li pou l rive sou estidyo a. San entènèt ditou, se
opsyon 1 an ki mache.

### 3) Webcam regilye / kamera USB / capture HDMI

Branche webcam la oswa bwat capture HDMI a (kamera pwofesyonèl → HDMI →
capture → USB), **🔄 Rafrechi lis aparèy yo**, chwazi aparèy la, teste
preview a, mete l nan yon plas CAM. Plizyè webcam/capture ka ale nan
plizyè plas. Si aparèy la okipe nan yon lòt pwogram (Zoom/OBS), fèmen l.

**iPhone:** sou Windows, iPhone pa vin webcam pa kab USB natifman. Sou Mac,
**Continuity Camera** fè l parèt kòm kamera. Sinon opsyon 2 a (lyen kamera +
kòd chanm) mache sou iPhone tou.
