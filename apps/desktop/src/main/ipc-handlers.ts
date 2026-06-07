import { ipcMain } from 'electron';
import { io, Socket } from 'socket.io-client';
import { togglePanel, getMainWindow, getStore } from './index';

const VOICE_SERVICE_URL = process.env.VOICE_SERVICE_URL || 'http://localhost:4007';

let socket: Socket | null = null;

function getSocket(): Socket {
  if (socket?.connected) return socket;

  const store = getStore();
  const token = store.get('authToken', '') as string;

  const socketOpts: any = {
    transports: ['polling', 'websocket'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 2000,
    reconnectionDelayMax: 30000,
    timeout: 10000,
  };
  if (token) {
    socketOpts.auth = { token };
  }

  socket = io(`${VOICE_SERVICE_URL}/voice`, socketOpts);

  socket.on('connect_error', (err: Error) => {
    console.error('[JARVIS IPC] Socket connect error:', err.message);
  });

  // Relay all server events to renderer
  const relayEvents = [
    'connect',
    'disconnect',
    'status',
    'agent-state',
    'ai-response',
    'proactive-message',
    'command-confirm',
    'command-result',
    'code-analysis',
    'transcription',
    'audio',
    'engines',
    'auth-error',
    'rate-limited',
  ];

  for (const event of relayEvents) {
    socket.on(event, (...args: any[]) => {
      const win = getMainWindow();
      if (win && !win.isDestroyed()) {
        win.webContents.send('agent-event', event, ...args);
      }
    });
  }

  socket.on('connect', () => {
    const win = getMainWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.send('agent-event', 'connection-status', { connected: true });
    }
  });

  socket.on('disconnect', () => {
    const win = getMainWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.send('agent-event', 'connection-status', { connected: false });
    }
  });

  return socket;
}

export function registerIpcHandlers() {
  // Initialize socket connection
  getSocket();

  ipcMain.handle('toggle-panel', () => {
    togglePanel();
    return true;
  });

  ipcMain.handle('send-message', (_event, text: string) => {
    const s = getSocket();
    s.emit('voice-chat', { text });
    return true;
  });

  ipcMain.handle('approve-command', (_event, commandId: string) => {
    const s = getSocket();
    s.emit('approve-command', { commandId, approved: true });
    return true;
  });

  ipcMain.handle('reject-command', (_event, commandId: string) => {
    const s = getSocket();
    s.emit('approve-command', { commandId, approved: false });
    return true;
  });

  ipcMain.handle('approve-fix', (_event, id: string) => {
    const s = getSocket();
    s.emit('approve-fix', { alertId: id, approved: true });
    return true;
  });

  ipcMain.handle('start-voice', () => {
    // Voice recording is handled in the renderer via Web Audio API
    // This just signals the main process that voice mode is active
    return true;
  });

  ipcMain.handle('stop-voice', () => {
    return true;
  });

  ipcMain.handle('send-audio', (_event, audioBuffer: ArrayBuffer, source?: string) => {
    const s = getSocket();
    if (source === 'wake-word') {
      // Send with source tag so server only checks for wake word, not forward to agent
      s.emit('audio', { audio: Buffer.from(audioBuffer), source: 'wake-word' });
    } else {
      s.emit('audio', Buffer.from(audioBuffer));
    }
    return true;
  });

  ipcMain.handle('notify-clap', () => {
    const s = getSocket();
    s.emit('clap-detected');
    return true;
  });

  ipcMain.handle('get-status', () => {
    const s = getSocket();
    return { connected: s.connected };
  });

  ipcMain.handle('minimize-window', () => {
    const win = getMainWindow();
    if (win) win.minimize();
    return true;
  });

  ipcMain.handle('close-window', () => {
    const win = getMainWindow();
    if (win) win.hide();
    return true;
  });

  ipcMain.handle('set-auth-token', (_event, token: string) => {
    const store = getStore();
    store.set('authToken', token);
    // Reconnect with new token
    if (socket) {
      socket.disconnect();
      socket = null;
    }
    getSocket();
    return true;
  });
}
