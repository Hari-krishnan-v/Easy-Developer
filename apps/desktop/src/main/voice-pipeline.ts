/**
 * Voice Pipeline Documentation
 *
 * The voice pipeline uses Web Audio API in the renderer process:
 *
 * RECORDING (Renderer):
 *   navigator.mediaDevices.getUserMedia({ audio: true })
 *   → AudioWorkletNode captures PCM frames
 *   → Sends ArrayBuffer to main process via IPC ('send-audio')
 *
 * STT (Main → Server):
 *   Main process forwards audio buffer via socket.io 'audio' event
 *   → Server runs whisper.cpp on the buffer
 *   → Returns transcription via 'transcription' event
 *   → Relayed to renderer via IPC 'agent-event'
 *
 * CHAT (Main → Server):
 *   Transcribed text sent via socket.io 'voice-chat' event
 *   → Server processes via AgentBrain
 *   → Returns response via 'ai-response' event
 *   → Relayed to renderer via IPC 'agent-event'
 *
 * TTS (Server → Main → Renderer):
 *   Server synthesizes audio via Piper
 *   → Sends WAV buffer via 'audio' event
 *   → Main relays to renderer via IPC 'agent-event'
 *   → Renderer plays via AudioContext.decodeAudioData() + AudioBufferSourceNode
 *
 * MODES:
 *   - Push-to-talk: Global shortcut CommandOrControl+Shift+J
 *   - Continuous listening: Toggle via tray menu
 *
 * No native dependencies needed — all audio handled by Chromium's Web Audio API.
 */

export {};
