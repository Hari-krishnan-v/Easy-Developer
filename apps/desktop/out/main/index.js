"use strict";
Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
const electron = require("electron");
const path = require("path");
const fs = require("fs");
const socket_ioClient = require("socket.io-client");
let tray = null;
function setupTray() {
  electron.nativeImage.createFromBuffer(
    Buffer.alloc(0)
    // Placeholder — electron-vite will handle the icon
  ).resize({ width: 16, height: 16 });
  const trayIcon = electron.nativeImage.createEmpty();
  tray = new electron.Tray(trayIcon);
  tray.setToolTip("JARVIS - Easy Developer");
  const contextMenu = electron.Menu.buildFromTemplate([
    {
      label: "Show/Hide",
      click: () => {
        const win = getMainWindow();
        if (win?.isVisible()) {
          hideWindow();
        } else {
          showWindow();
        }
      }
    },
    { type: "separator" },
    {
      label: "Toggle Voice (⌘⇧J)",
      click: () => {
        const win = getMainWindow();
        win?.webContents.send("agent-event", "toggle-voice", {});
      }
    },
    { type: "separator" },
    {
      label: "Quit",
      click: () => electron.app.quit()
    }
  ]);
  tray.setContextMenu(contextMenu);
  tray.on("click", () => {
    const win = getMainWindow();
    if (win?.isVisible()) {
      hideWindow();
    } else {
      showWindow();
    }
  });
}
const VOICE_SERVICE_URL = process.env.VOICE_SERVICE_URL || "http://localhost:4007";
let socket = null;
function getSocket() {
  if (socket?.connected) return socket;
  const store2 = getStore();
  const token = store2.get("authToken", "");
  const socketOpts = {
    transports: ["polling", "websocket"],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 2e3,
    reconnectionDelayMax: 3e4,
    timeout: 1e4
  };
  if (token) {
    socketOpts.auth = { token };
  }
  socket = socket_ioClient.io(`${VOICE_SERVICE_URL}/voice`, socketOpts);
  socket.on("connect_error", (err) => {
    console.error("[JARVIS IPC] Socket connect error:", err.message);
  });
  const relayEvents = [
    "connect",
    "disconnect",
    "status",
    "agent-state",
    "ai-response",
    "proactive-message",
    "command-confirm",
    "command-result",
    "code-analysis",
    "transcription",
    "audio",
    "engines",
    "auth-error",
    "rate-limited"
  ];
  for (const event of relayEvents) {
    socket.on(event, (...args) => {
      const win = getMainWindow();
      if (win && !win.isDestroyed()) {
        win.webContents.send("agent-event", event, ...args);
      }
    });
  }
  socket.on("connect", () => {
    const win = getMainWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.send("agent-event", "connection-status", { connected: true });
    }
  });
  socket.on("disconnect", () => {
    const win = getMainWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.send("agent-event", "connection-status", { connected: false });
    }
  });
  return socket;
}
function registerIpcHandlers() {
  getSocket();
  electron.ipcMain.handle("toggle-panel", () => {
    togglePanel();
    return true;
  });
  electron.ipcMain.handle("send-message", (_event, text) => {
    const s = getSocket();
    s.emit("voice-chat", { text });
    return true;
  });
  electron.ipcMain.handle("approve-command", (_event, commandId) => {
    const s = getSocket();
    s.emit("approve-command", { commandId, approved: true });
    return true;
  });
  electron.ipcMain.handle("reject-command", (_event, commandId) => {
    const s = getSocket();
    s.emit("approve-command", { commandId, approved: false });
    return true;
  });
  electron.ipcMain.handle("approve-fix", (_event, id) => {
    const s = getSocket();
    s.emit("approve-fix", { alertId: id, approved: true });
    return true;
  });
  electron.ipcMain.handle("start-voice", () => {
    return true;
  });
  electron.ipcMain.handle("stop-voice", () => {
    return true;
  });
  electron.ipcMain.handle("send-audio", (_event, audioBuffer, source) => {
    const s = getSocket();
    if (source === "wake-word") {
      s.emit("audio", { audio: Buffer.from(audioBuffer), source: "wake-word" });
    } else {
      s.emit("audio", Buffer.from(audioBuffer));
    }
    return true;
  });
  electron.ipcMain.handle("notify-clap", () => {
    const s = getSocket();
    s.emit("clap-detected");
    return true;
  });
  electron.ipcMain.handle("get-status", () => {
    const s = getSocket();
    return { connected: s.connected };
  });
  electron.ipcMain.handle("minimize-window", () => {
    const win = getMainWindow();
    if (win) win.minimize();
    return true;
  });
  electron.ipcMain.handle("close-window", () => {
    const win = getMainWindow();
    if (win) win.hide();
    return true;
  });
  electron.ipcMain.handle("set-auth-token", (_event, token) => {
    const store2 = getStore();
    store2.set("authToken", token);
    if (socket) {
      socket.disconnect();
      socket = null;
    }
    getSocket();
    return true;
  });
}
const isDev = !electron.app.isPackaged;
const storeDefaults = { autoLaunch: false, voiceMode: "push-to-talk", authToken: "" };
class SimpleStore {
  data;
  filePath;
  constructor() {
    const dir = path.join(electron.app.getPath("userData"), "config");
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    this.filePath = path.join(dir, "settings.json");
    try {
      this.data = { ...storeDefaults, ...JSON.parse(fs.readFileSync(this.filePath, "utf-8")) };
    } catch {
      this.data = { ...storeDefaults };
    }
  }
  get(key, fallback) {
    return this.data[key] ?? fallback ?? storeDefaults[key];
  }
  set(key, value) {
    this.data[key] = value;
    try {
      fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2));
    } catch {
    }
  }
}
const store = new SimpleStore();
let mainWindow = null;
let isOrbMode = true;
const ORB_SIZE = { width: 72, height: 72 };
const PANEL_SIZE = { width: 400, height: 520 };
function getBottomRightPosition(size) {
  const display = electron.screen.getPrimaryDisplay();
  const { width, height } = display.workAreaSize;
  return {
    x: width - size.width - 20,
    y: height - size.height - 20
  };
}
function createWindow() {
  const pos = getBottomRightPosition(ORB_SIZE);
  mainWindow = new electron.BrowserWindow({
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
      preload: path.join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });
  mainWindow.setIgnoreMouseEvents(false);
  if (isDev && process.env["ELECTRON_RENDERER_URL"]) {
    mainWindow.loadURL(process.env["ELECTRON_RENDERER_URL"]);
  } else {
    mainWindow.loadFile(path.join(__dirname, "../renderer/index.html"));
  }
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
}
function togglePanel() {
  if (!mainWindow) return;
  isOrbMode = !isOrbMode;
  const size = isOrbMode ? ORB_SIZE : PANEL_SIZE;
  const pos = getBottomRightPosition(size);
  mainWindow.setSize(size.width, size.height);
  mainWindow.setPosition(pos.x, pos.y);
  mainWindow.setResizable(!isOrbMode);
}
function showWindow() {
  mainWindow?.show();
}
function hideWindow() {
  mainWindow?.hide();
}
function getMainWindow() {
  return mainWindow;
}
function getStore() {
  return store;
}
const gotLock = electron.app.requestSingleInstanceLock();
if (!gotLock) {
  electron.app.quit();
} else {
  electron.app.on("second-instance", () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}
electron.app.whenReady().then(async () => {
  if (process.platform === "darwin") {
    const micStatus = electron.systemPreferences.getMediaAccessStatus("microphone");
    if (micStatus !== "granted") {
      await electron.systemPreferences.askForMediaAccess("microphone");
    }
  }
  electron.session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    if (permission === "media" || permission === "audioCapture") {
      callback(true);
    } else {
      callback(false);
    }
  });
  createWindow();
  setupTray();
  registerIpcHandlers();
  electron.globalShortcut.register("CommandOrControl+Shift+J", () => {
    if (!mainWindow) return;
    mainWindow.webContents.send("agent-event", "toggle-voice", {});
  });
});
electron.app.on("will-quit", () => {
  electron.globalShortcut.unregisterAll();
});
electron.app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    electron.app.quit();
  }
});
electron.app.on("activate", () => {
  if (!mainWindow) {
    createWindow();
  } else {
    mainWindow.show();
  }
});
exports.getMainWindow = getMainWindow;
exports.getStore = getStore;
exports.hideWindow = hideWindow;
exports.showWindow = showWindow;
exports.togglePanel = togglePanel;
