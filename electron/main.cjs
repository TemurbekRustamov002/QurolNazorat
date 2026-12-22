const { app, BrowserWindow, dialog, session } = require('electron');
const http = require('http');
const path = require('path');
const { spawn } = require('child_process');

const PORT = 3481;
const BASE_URL = `http://127.0.0.1:${PORT}`;
let serverProcess = null;
let mainWindow = null;

function stopLocalServer() {
  if (serverProcess && !serverProcess.killed) {
    serverProcess.kill();
    serverProcess = null;
  }
}

function startLocalServer() {
  const userDataVault = path.join(app.getPath('userData'), 'QurolNazoratVault');
  const serverEntry = path.join(__dirname, '..', 'dist-server', 'server.mjs');

  // Run bundled ESM Express server inside Electron's built-in Node runtime (no external Node/tsx needed)
  serverProcess = spawn(process.execPath, [serverEntry], {
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: '1',
      NODE_ENV: 'production',
      PORT: String(PORT),
      VAULT_DIR: userDataVault,
    },
    stdio: 'ignore',
    windowsHide: true,
  });

  serverProcess.on('error', (err) => {
    dialog.showErrorBox(
      'QurolNazorat — Server xatosi',
      `Mahalliy serverni ishga tushirib bo‘lmadi: ${err.message}`
    );
  });
}

function waitForServer(timeoutMs = 15000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      const req = http.get(`${BASE_URL}/api/auth/status`, (res) => {
        res.resume();
        if (res.statusCode && res.statusCode < 500) {
          resolve();
        } else {
          retry();
        }
      });
      req.on('error', retry);
      req.setTimeout(1000, () => {
        req.destroy();
        retry();
      });
    };

    const retry = () => {
      if (Date.now() - start >= timeoutMs) {
        reject(new Error('Mahalliy server belgilangan vaqtda javob bermadi.'));
        return;
      }
      setTimeout(check, 250);
    };

    check();
  });
}

async function createWindow() {
  // Block any external network requests at Electron session level for strict offline privacy
  session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
    const url = details.url || '';
    const isLocal =
      url.startsWith(`http://127.0.0.1:${PORT}`) ||
      url.startsWith(`http://localhost:${PORT}`) ||
      url.startsWith('data:') ||
      url.startsWith('blob:') ||
      url.startsWith('devtools:');
    callback({ cancel: !isLocal });
  });

  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1080,
    minHeight: 720,
    title: 'QurolNazorat — Ovchilar va Qurollar Reyestri',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  try {
    await waitForServer();
    await mainWindow.loadURL(BASE_URL);
  } catch (err) {
    dialog.showErrorBox(
      'QurolNazorat — Ishga tushirish xatosi',
      err instanceof Error ? err.message : 'Mahalliy serverga ulanib bo‘lmadi.'
    );
    app.quit();
  }
}

const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    startLocalServer();
    createWindow();
  });

  app.on('before-quit', stopLocalServer);

  app.on('window-all-closed', () => {
    stopLocalServer();
    app.quit();
  });
}
