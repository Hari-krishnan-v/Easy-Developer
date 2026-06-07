"use strict";
const electron = require("electron");
electron.contextBridge.exposeInMainWorld("jarvis", {
  sendMessage: (text) => electron.ipcRenderer.invoke("send-message", text),
  togglePanel: () => electron.ipcRenderer.invoke("toggle-panel"),
  approveCommand: (id) => electron.ipcRenderer.invoke("approve-command", id),
  rejectCommand: (id) => electron.ipcRenderer.invoke("reject-command", id),
  approveFix: (id) => electron.ipcRenderer.invoke("approve-fix", id),
  startVoice: () => electron.ipcRenderer.invoke("start-voice"),
  stopVoice: () => electron.ipcRenderer.invoke("stop-voice"),
  sendAudio: (buffer, source) => electron.ipcRenderer.invoke("send-audio", buffer, source),
  minimizeWindow: () => electron.ipcRenderer.invoke("minimize-window"),
  closeWindow: () => electron.ipcRenderer.invoke("close-window"),
  notifyClap: () => electron.ipcRenderer.invoke("notify-clap"),
  getStatus: () => electron.ipcRenderer.invoke("get-status"),
  setAuthToken: (token) => electron.ipcRenderer.invoke("set-auth-token", token),
  onAgentEvent: (callback) => {
    const handler = (_e, event, ...args) => {
      callback(event, ...args);
    };
    electron.ipcRenderer.on("agent-event", handler);
    return () => electron.ipcRenderer.removeListener("agent-event", handler);
  },
  removeAllListeners: () => electron.ipcRenderer.removeAllListeners("agent-event")
});
