// NEVS LIVE STUDIO desktop shell — preload.
// The studio page runs as a normal web page (contextIsolation on,
// nodeIntegration off). We only expose a tiny marker so the studio can
// tell it is running inside the desktop app if it ever needs to.
const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('NEVS_DESKTOP', {
  desktop: true,
  platform: process.platform,
});
