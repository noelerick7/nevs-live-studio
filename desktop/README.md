<p align="center"><img src="assets/logo.png" alt="NEVS LIVE STUDIO" width="220"></p>

# NEVS LIVE STUDIO — App òdinatè Windows

App Windows pou estidyo pwodiksyon live la. Li louvri estidyo a
(https://nevs-live-studio.onrender.com/) nan yon fenèt app apa sou òdinatè a :
10 kamera, Preview/Program, transition, **son mixer dirèk** (oswa son kamera,
se ou k ap chwazi), anrejistreman.

Paske app la chaje estidyo a sou entènèt, **li toujou ajou** : chak amelyorasyon
estidyo a parèt ladan l otomatikman, san w pa bezwen reenstale. Ou bezwen
entènèt pou w itilize l (menm jan ak estidyo a nan navigatè a).

## Kijan pou w enstale l

1. Telechaje **`NevLiveStudio-Setup.exe`** nan dènye release la :
   https://github.com/noelerick7/nevs-live-studio/releases
2. Double-klike fichye a pou w kòmanse enstalasyon an.
3. **Si Windows SmartScreen parèt** (« Windows protected your PC ») :
   se paske app la poko gen siyati dijital peye a — se nòmal pou yon app
   endepandan. Klike **« More info »**, epi klike **« Run anyway »**.
4. Swiv enstalè a (Next → Install → Finish). Ou ka chwazi kote pou l enstale.
5. Yon rakousi **NEVS LIVE STUDIO** ap parèt sou Desktop la ak nan meni Start la.

> Premye fwa w louvri l, estidyo a ka pran ~50 segonn pou l parèt si sèvè
> gratis la t ap dòmi. App la reeseye pou kont li — tann yon ti moman.

## Itilizasyon

- **Kamera telefòn yo** : sou chak telefòn (Android/iPhone), louvri
  https://nevs-live-studio.onrender.com/camera.html epi mete menm kòd chanm
  ak estidyo a. (Meni **Fichye → Paj kamera telefòn nan** nan app la.)
- **Kamera USB / HDMI capture / mixer** : branche yo nan òdinatè a anvan w
  louvri app la ; yo ap parèt nan lis aparèy estidyo a. Aksepte pèmisyon
  kamera/mikwo a si Windows mande l.
- **Son** : nan panèl **SON MIXER DIRECT** la, chwazi **Son Kamera**,
  **Son Mixer Dirèk** oswa **Mixer+Kamera** anvan w anrejistre oswa w fè live.
- **Plen ekran** : F11. **Rechaje** : Ctrl+R.
- **Mizajou app la** : app la verifye pou kont li si gen yon nouvo vèsyon
  desktop, epi li pwopoze w telechaje l. Ou ka verifye manyèlman tou :
  meni **Èd → Verifye mizajou app la**.

## Pou devlopè a

```bash
cd desktop
npm install
npm start          # lanse app la an devlopman
npm run dist       # konstwi enstalè Windows la (dist/NevLiveStudio-Setup.exe)
```

Enstalè ofisyèl la konstwi sou GitHub Actions (workflow
**Build NEVS LIVE STUDIO Windows**, `.github/workflows/build-windows.yml`)
sou yon machin Windows, epi li pibliye nan release `desktop-v1.0.1` ak
fichye `NevLiveStudio-Setup.exe`.

Ikòn nan se logo ofisyèl NEVS LIVE STUDIO a (`assets/logo.png`, `assets/icon.png`, `build/icon.ico`).
