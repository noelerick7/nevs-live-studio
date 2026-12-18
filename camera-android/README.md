# NEVS LIVE CAMERA — app telefòn Android

![NEVS LIVE STUDIO](../assets/logo.png)

**NEVS LIVE CAMERA** fè telefòn Android ou a vin yon kamera (**CAM 1–10**) nan
**NEVS LIVE STUDIO** sou òdinatè a. Se app telefòn ofisyèl estidyo a, ak logo
NEVS LIVE STUDIO a kòm ikòn.

## Enstalasyon

1. Telechaje `NevLiveCamera.apk` nan dènye release **camera-v…** la.
2. Louvri fichye a sou telefòn nan epi tape **Enstale**.
   - Si Android mande otorizasyon pou enstale app ki soti deyò Play Store,
     aksepte l pou navigatè oswa aplikasyon fichye w la.
3. Louvri **NEVS LIVE CAMERA** epi aksepte pèmisyon **kamera** ak **mikwo** yo.

## Kijan pou w konekte telefòn nan kòm kamera

1. Sou òdinatè a, louvri **NEVS LIVE STUDIO** epi konekte ak yon **kòd chanm**
   (pa egzanp `1234`).
2. Sou telefòn nan, louvri **NEVS LIVE CAMERA**.
3. Mete **menm kòd chanm nan**, chwazi plas la (**CAM 1**, CAM 2, … CAM 10),
   epi tape **Konekte**.
4. Telefòn nan ap parèt nan estidyo a kòm kamera chwazi a. Chak telefòn
   anplis pran yon lòt plas CAM.

Ekran telefòn nan rete limen pandan l ap filme, epi app la mache an
**portrait kou landscape** — vire telefòn nan jan w vle filme a.

## Wi-Fi oswa kab USB?

- **Wi-Fi (opsyon prensipal app sa a):** telefòn nan ak òdinatè a sou menm
  rezo Wi-Fi a (oswa telefòn nan gen entènèt), epi yo itilize menm kòd chanm
  nan. Se fason app sa a konekte.
- **Kab USB:** si w branche telefòn nan dirèk sou òdinatè a ak yon kab USB
  **done** (pa kab ki chaje sèlman), sou Android 14+ ou ka chwazi mòd
  **Webcam** nan notifikasyon USB telefòn nan — telefòn nan parèt nan
  estidyo a tankou yon webcam, san w pa bezwen app sa a. Gade panèl
  « Kamera telefòn pa kab USB + webcam » nan estidyo a pou etap yo.
  Ou ka itilize kab la tou pou chaje telefòn nan pandan w ap filme ak Wi-Fi.

## Paramèt ak mizajou

Tape bouton **⚙** anlè adwat nan app la:

- **🔄 Verifye mizajou** — app la tcheke nouvo vèsyon **camera-v…** yo epi
  li telechaje epi enstale nouvo APK a sou ansyen an.
- **↻ Rechaje paj kamera a** — si imaj la bloke oswa koneksyon an koupe.
- **🌐 Louvri estidyo a nan navigatè a.**

## Nòt onèt

- App la bezwen **entènèt** pou l rive nan estidyo a
  (`https://nevs-live-studio.onrender.com/camera.html`) epi pou mizajou yo.
- Kalite imaj la depann de kamera telefòn nan ak vitès rezo a.
- APK a se yon **debug APK** pou premye enstalasyon/tès: anvan distribisyon
  piblik, fòk yon keystore release konsistan (lokal, pa janm upload) pou
  mizajou yo enstale sou ansyen an san pwoblèm.

## Konstriksyon (devlopè)

- Kotlin natif, yon sèl modil, WebView ki chaje paj kamera ofisyèl la.
- Workflow GitHub Actions: `.github/workflows/build-camera-android.yml`
  (nan rasin repo a) — `assembleDebug`, release **camera-v1.0.0**,
  asset `NevLiveCamera.apk`.
