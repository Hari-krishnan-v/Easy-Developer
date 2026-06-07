import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('jarvis', {
  sendMessage: (text: string) => ipcRenderer.invoke('send-message', text),
  togglePanel: () => ipcRenderer.invoke('toggle-panel'),
  approveCommand: (id: string) => ipcRenderer.invoke('approve-command', id),
  rejectCommand: (id: string) => ipcRenderer.invoke('reject-command', id),
  approveFix: (id: string) => ipcRenderer.invoke('approve-fix', id),
  startVoice: () => ipcRenderer.invoke('start-voice'),
  stopVoice: () => ipcRenderer.invoke('stop-voice'),
  sendAudio: (buffer: ArrayBuffer, source?: string) => ipcRenderer.invoke('send-audio', buffer, source),
  minimizeWindow: () => ipcRenderer.invoke('minimize-window'),
  closeWindow: () => ipcRenderer.invoke('close-window'),
  notifyClap: () => ipcRenderer.invoke('notify-clap'),
  getStatus: () => ipcRenderer.invoke('get-status'),
  setAuthToken: (token: string) => ipcRenderer.invoke('set-auth-token', token),
  onAgentEvent: (callback: (event: string, ...args: any[]) => void) => {
    const handler = (_e: Electron.IpcRendererEvent, event: string, ...args: any[]) => {
      callback(event, ...args);
    };
    ipcRenderer.on('agent-event', handler);
    return () => ipcRenderer.removeListener('agent-event', handler);
  },
  removeAllListeners: () => ipcRenderer.removeAllListeners('agent-event'),
});
