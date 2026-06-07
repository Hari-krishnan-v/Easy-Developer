import { app, BrowserWindow, globalShortcut, screen, session, systemPreferences } from 'electron';
import { join } from 'path';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { setupTray } from './tray';
import { registerIpcHandlers } from './ipc-handlers';

const isDev = !app.isPackaged;

// Simple JSON store (avoids electron-store ESM/CJS issues)
const storeDefaults = { autoLaunch: false, voiceMode: 'push-to-talk', authToken: '' };
type StoreData = typeof storeDefaults;

class SimpleStore {
  private data: StoreData;
  private filePath: string;

  constructor() {
    const dir = join(app.getPath('userData'), 'config');
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    this.filePath = join(dir, 'settings.json');
    try {
      this.data = { ...storeDefaults, ...JSON.parse(readFileSync(this.filePath, 'utf-8')) };
    } catch {
      this.data = { ...storeDefaults };
    }
  }

  get<K extends keyof StoreData>(key: K, fallback?: StoreData[K]): StoreData[K] {
    return this.data[key] ?? fallback ?? storeDefaults[key];
  }

  set<K extends keyof StoreData>(key: K, value: StoreData[K]) {
    this.data[key] = value;
    try { writeFileSync(this.filePath, JSON.stringify(this.data, null, 2)); } catch {}
  }
}

const store = new SimpleStore();

let mainWindow: BrowserWindow | null = null;
let isOrbMode = true;

const ORB_SIZE = { width: 72, height: 72 };
const PANEL_SIZE = { width: 400, height: 520 };

function getBottomRightPosition(size: { width: number; height: number }) {
  const display = screen.getPrimaryDisplay();
  const { width, height } = display.workAreaSize;
  return {
    x: width - size.width - 20,
    y: height - size.height - 20,
  };
}

function createWindow() {
  const pos = getBottomRightPosition(ORB_SIZE);

  mainWindow = new BrowserWindow({
    width: ORB_SIZE.width,
    height: ORB_SIZE.height,
    x: pos.x,
    y: pos.y,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  // Click-through when in orb mode (macOS)
  mainWindow.setIgnoreMouseEvents(false);

  if (isDev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL']);
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Prevent window from appearing in Mission Control
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
}

export function togglePanel() {
  if (!mainWindow) return;

  isOrbMode = !isOrbMode;
  const size = isOrbMode ? ORB_SIZE : PANEL_SIZE;
  const pos = getBottomRightPosition(size);

  mainWindow.setSize(size.width, size.height);
  mainWindow.setPosition(pos.x, pos.y);
  mainWindow.setResizable(!isOrbMode);
}

export function showWindow() {
  mainWindow?.show();
}

export function hideWindow() {
  mainWindow?.hide();
}

export function getMainWindow(): BrowserWindow | null {
  return mainWindow;
}

export function getStore(): SimpleStore {
  return store;
}

// Single instance lock
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

app.whenReady().then(async () => {
  // Request microphone permission on macOS (required for wake word + voice)
  if (process.platform === 'darwin') {
    const micStatus = systemPreferences.getMediaAccessStatus('microphone');
    if (micStatus !== 'granted') {
      await systemPreferences.askForMediaAccess('microphone');
    }
  }

  // Auto-grant permission requests from renderer
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    if (permission === 'media' || permission === 'audioCapture') {
      callback(true);
    } else {
      callback(false);
    }
  });

  createWindow();
  setupTray();
  registerIpcHandlers();

  // Global shortcut for push-to-talk
  globalShortcut.register('CommandOrControl+Shift+J', () => {
    if (!mainWindow) return;
    mainWindow.webContents.send('agent-event', 'toggle-voice', {});
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  // Keep running in tray on macOS
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (!mainWindow) {
    createWindow();
  } else {
    mainWindow.show();
  }
});
