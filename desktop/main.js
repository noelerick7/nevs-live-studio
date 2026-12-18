// NEVS LIVE STUDIO — Windows desktop app (Electron).
// Loads the live studio from Render so the app is always up to date:
// every studio improvement ships to the desktop automatically, no reinstall.
const { app, BrowserWindow, Menu, dialog, shell, session } = require('electron');
const path = require('path');
const https = require('https');

const STUDIO_URL = 'https://nevs-live-studio.onrender.com/';
const CAMERA_URL = 'https://nevs-live-studio.onrender.com/camera.html';
const RELEASES_API = 'https://api.github.com/repos/noelerick7/nevs-live-studio/releases?per_page=20';
const RELEASES_PAGE = 'https://github.com/noelerick7/nevs-live-studio/releases';

let mainWindow = null;

// Single instance: a second launch just focuses the studio already open.
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
  app.whenReady().then(start);
}

function start() {
  allowMediaPermissions();
  createWindow();
  buildMenu();
  checkForUpdate(false);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
}

// Camera / microphone / screen-share / notifications: the studio needs them
// (phone cameras arrive over WebRTC, mixer + USB/HDMI capture are local).
function allowMediaPermissions() {
  const allowed = new Set([
    'media',
    'mediaKeySystem',
    'display-capture',
    'notifications',
    'fullscreen',
    'pointerLock',
    'clipboard-sanitized-write',
  ]);
  const ses = session.defaultSession;
  ses.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(allowed.has(permission));
  });
  ses.setPermissionCheckHandler((_wc, permission) => allowed.has(permission));
  // Screen/window picker for display capture (program share / screen source).
  ses.setDisplayMediaRequestHandler((request, callback) => {
    const { desktopCapturer } = require('electron');
    desktopCapturer
      .getSources({ types: ['screen', 'window'] })
      .then((sources) => callback({ video: sources[0], audio: 'loopback' }))
      .catch(() => callback({}));
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1600,
    height: 950,
    minWidth: 1024,
    minHeight: 640,
    title: 'NEVS LIVE STUDIO',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    backgroundColor: '#101218',
    autoHideMenuBar: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.loadURL(STUDIO_URL);

  // Free Render instance sleeps: first load can take ~50 s or fail once.
  // Retry quietly instead of showing a dead error page.
  let retries = 0;
  mainWindow.webContents.on('did-fail-load', (_e, errorCode, _desc, validatedURL) => {
    if (errorCode === -3) return; // aborted (navigation replaced it)
    if (!validatedURL || !validatedURL.startsWith('https://nevs-live-studio.onrender.com')) return;
    if (retries < 6) {
      retries += 1;
      setTimeout(() => {
        if (mainWindow && !mainWindow.isDestroyed()) mainWindow.loadURL(STUDIO_URL);
      }, 8000);
    }
  });
  mainWindow.webContents.on('did-finish-load', () => { retries = 0; });

  // External links (Facebook/YouTube help, downloads) open in the browser;
  // studio/camera pages stay inside the app.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://nevs-live-studio.onrender.com')) {
      return { action: 'allow' };
    }
    shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('https://nevs-live-studio.onrender.com')) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  mainWindow.on('closed', () => { mainWindow = null; });
}

function buildMenu() {
  const template = [
    {
      label: 'Fichye',
      submenu: [
        {
          label: 'Louvri estidyo a',
          accelerator: 'CmdOrCtrl+H',
          click: () => mainWindow && mainWindow.loadURL(STUDIO_URL),
        },
        {
          label: 'Paj kamera telefòn nan',
          click: () => shell.openExternal(CAMERA_URL),
        },
        { type: 'separator' },
        { label: 'Fèmen', accelerator: 'CmdOrCtrl+Q', role: 'quit' },
      ],
    },
    {
      label: 'Afichaj',
      submenu: [
        { label: 'Rechaje', accelerator: 'CmdOrCtrl+R', role: 'reload' },
        { label: 'Rechaje (fòse)', accelerator: 'CmdOrCtrl+Shift+R', role: 'forceReload' },
        { type: 'separator' },
        { label: 'Zoom +', accelerator: 'CmdOrCtrl+=', role: 'zoomIn' },
        { label: 'Zoom -', accelerator: 'CmdOrCtrl+-', role: 'zoomOut' },
        { label: 'Zoom nòmal', accelerator: 'CmdOrCtrl+0', role: 'resetZoom' },
        { type: 'separator' },
        { label: 'Plen ekran', accelerator: 'F11', role: 'togglefullscreen' },
        { label: 'Zouti devlopè', accelerator: 'CmdOrCtrl+Shift+I', role: 'toggleDevTools' },
      ],
    },
    {
      label: 'Èd',
      submenu: [
        {
          label: 'Verifye mizajou app la',
          click: () => checkForUpdate(true),
        },
        {
          label: 'Sou NEVS LIVE STUDIO',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'NEVS LIVE STUDIO',
              message: `NEVS LIVE STUDIO v${app.getVersion()}`,
              detail:
                'Estidyo pwodiksyon live : 10 kamera, Preview/Program, ' +
                'transition, son mixer dirèk, anrejistreman.\n\n' +
                'App la chaje estidyo a sou entènèt, kidonk li toujou ajou.',
            });
          },
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// Lightweight update check: look for a newer desktop-vX.Y.Z GitHub release
// and offer the installer. The studio itself updates on the web, so this
// only matters when the desktop shell itself changes. Silent when offline.
function checkForUpdate(manual) {
  const req = https.get(
    RELEASES_API,
    { headers: { 'User-Agent': 'NEVS-LIVE-STUDIO', Accept: 'application/vnd.github+json' } },
    (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        try {
          const releases = JSON.parse(body);
          if (!Array.isArray(releases)) throw new Error('bad response');
          const desktop = releases
            .map((r) => {
              const m = /^desktop-v(\d+)\.(\d+)\.(\d+)$/.exec(r.tag_name || '');
              return m ? { version: [ +m[1], +m[2], +m[3] ], release: r } : null;
            })
            .filter(Boolean)
            .sort((a, b) => compareVersion(b.version, a.version));
          const current = app.getVersion().split('.').map(Number);
          if (desktop.length && compareVersion(desktop[0].version, current) > 0) {
            const latest = desktop[0].version.join('.');
            dialog
              .showMessageBox(mainWindow, {
                type: 'info',
                title: 'Mizajou disponib',
                message: `NEVS LIVE STUDIO v${latest} disponib.`,
                detail: 'Ou vle telechaje nouvo enstalè a ?',
                buttons: ['Telechaje', 'Pita'],
                defaultId: 0,
                cancelId: 1,
              })
              .then(({ response }) => {
                if (response === 0) {
                  const asset = (desktop[0].release.assets || []).find((a) =>
                    /NevLiveStudio-Setup\.exe$/i.test(a.name)
                  );
                  shell.openExternal(asset ? asset.browser_download_url : RELEASES_PAGE);
                }
              });
          } else if (manual) {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'Mizajou',
              message: 'App la ajou.',
              detail: `Vèsyon aktyèl la se v${app.getVersion()}.`,
            });
          }
        } catch (_e) {
          if (manual) showUpdateError();
        }
      });
    }
  );
  req.on('error', () => { if (manual) showUpdateError(); });
  req.setTimeout(10000, () => req.destroy());
}

function showUpdateError() {
  dialog.showMessageBox(mainWindow, {
    type: 'warning',
    title: 'Mizajou',
    message: 'Nou pa t ka verifye mizajou a.',
    detail: 'Verifye koneksyon entènèt ou epi reeseye.',
  });
}

function compareVersion(a, b) {
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

app.on('window-all-closed', () => {
  app.quit();
});
