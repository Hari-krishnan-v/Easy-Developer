import { useEffect, useCallback, useRef } from 'react';
import { JarvisOrb } from './components/JarvisOrb';
import { useAgentStore } from './stores/agent-store';
import { useWakeWord } from './hooks/use-wake-word';

declare global {
  interface Window {
    jarvis: {
      sendMessage: (text: string) => Promise<boolean>;
      togglePanel: () => Promise<boolean>;
      approveCommand: (id: string) => Promise<boolean>;
      rejectCommand: (id: string) => Promise<boolean>;
      approveFix: (id: string) => Promise<boolean>;
      startVoice: () => Promise<boolean>;
      stopVoice: () => Promise<boolean>;
      sendAudio: (buffer: ArrayBuffer, source?: string) => Promise<boolean>;
      minimizeWindow: () => Promise<boolean>;
      closeWindow: () => Promise<boolean>;
      notifyClap: () => Promise<boolean>;
      getStatus: () => Promise<{ connected: boolean }>;
      setAuthToken: (token: string) => Promise<boolean>;
      onAgentEvent: (callback: (event: string, ...args: any[]) => void) => () => void;
      removeAllListeners: () => void;
    };
  }
}

/**
 * Speak text using browser's built-in Speech Synthesis (works offline in Electron)
 */
function speak(text: string) {
  try {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();

    // Pause wake word detection while TTS plays (prevents feedback loop)
    window.dispatchEvent(new CustomEvent('jarvis-wake-pause'));

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.05;
    utterance.pitch = 0.95;
    utterance.volume = 0.9;
    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find(v => v.name.includes('Samantha'))
      || voices.find(v => v.name.includes('Daniel'))
      || voices.find(v => v.lang.startsWith('en') && v.localService);
    if (preferred) utterance.voice = preferred;

    utterance.onend = () => {
      // Resume wake word detection after TTS finishes
      window.dispatchEvent(new CustomEvent('jarvis-wake-resume'));
    };
    utterance.onerror = () => {
      window.dispatchEvent(new CustomEvent('jarvis-wake-resume'));
    };

    window.speechSynthesis.speak(utterance);
  } catch {}
}

// Preload voices (they load async)
if (window.speechSynthesis) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
}

export function App() {
  const store = useAgentStore();
  const greetedRef = useRef(false);
  const autoRecordRef = useRef(false);

  // "Jarvis" wake word → expand panel + auto-start recording
  const handleWakeWordDetected = useCallback(() => {
    console.log('[JARVIS] Wake word detected — activating voice input');
    if (!store.isExpanded) {
      window.jarvis.togglePanel();
      store.togglePanel();
    }
    store.setStatus('listening');
    // Signal AgentPanel to auto-start recording
    autoRecordRef.current = true;
    window.dispatchEvent(new CustomEvent('jarvis-auto-record'));
  }, [store.isExpanded]);

  const { isListening: wakeWordListening, startListening: startWakeWord } = useWakeWord({
    wakeWord: 'jarvis',
    onWakeWordDetected: handleWakeWordDetected,
    enabled: true,
  });

  // Start wake word detection after app loads
  useEffect(() => {
    const timer = setTimeout(() => {
      startWakeWord();
    }, 2000);
    return () => clearTimeout(timer);
  }, []);

  // Main event listener
  useEffect(() => {
    if (!window.jarvis) return;

    const cleanup = window.jarvis.onAgentEvent((event: string, ...args: any[]) => {
      const data = args[0];

      switch (event) {
        case 'connection-status':
          store.setConnected(data?.connected ?? false);
          break;

        case 'connect':
          store.setConnected(true);
          store.setOffline(false);
          break;

        case 'disconnect':
          store.setConnected(false);
          break;

        case 'status':
          if (data?.type) {
            store.setStatus(data.type);
            // Pause wake word during active states to prevent interference
            if (data.type === 'thinking' || data.type === 'speaking' || data.type === 'executing' || data.type === 'transcribing') {
              window.dispatchEvent(new CustomEvent('jarvis-wake-pause'));
            } else if (data.type === 'idle') {
              window.dispatchEvent(new CustomEvent('jarvis-wake-resume'));
            }
          }
          break;

        case 'agent-state':
          if (data?.status) store.setStatus(data.status);
          if (data?.mood) store.setMood(data.mood);
          break;

        case 'ai-response':
          store.addMessage({
            id: `ai-${Date.now()}`,
            role: 'assistant',
            text: data.text,
            mood: data.mood || 'neutral',
            timestamp: new Date(),
          });
          if (data.mood) store.setMood(data.mood);
          // Speak the response using browser TTS
          speak(data.text);
          store.setStatus('speaking');
          break;

        case 'proactive-message': {
          store.addAlert({
            id: data.id,
            type: data.type,
            title: data.title,
            message: data.message,
            priority: data.priority,
            timestamp: new Date(data.timestamp),
            read: false,
          });
          // Speak the greeting on first connect
          if (data.type === 'greeting' && !greetedRef.current) {
            greetedRef.current = true;
            // Short delay so the UI renders first
            setTimeout(() => speak(data.message), 800);
            store.setStatus('speaking');
          }
          break;
        }

        case 'command-confirm':
          store.addPendingCommand({
            commandId: data.commandId,
            type: data.type,
            command: data.command,
            description: data.description,
            timestamp: new Date(),
          });
          speak(`I need approval to run: ${data.description || data.command}`);
          break;

        case 'command-result':
          store.removePendingCommand(data.commandId);
          store.addMessage({
            id: `cmd-${Date.now()}`,
            role: 'system',
            text: data.success
              ? `Command executed: ${data.output || 'Success'}`
              : `Command failed: ${data.error || 'Unknown error'}`,
            timestamp: new Date(),
          });
          break;

        case 'code-analysis':
          store.addCodeAnalysis(data);
          break;

        case 'transcription':
          if (data?.text) {
            const text = data.text.toLowerCase().trim();
            console.log('[JARVIS] Transcription:', data.text);
            if (text.includes('jarvis') || text.includes('jarv') || text.includes('jervis')) {
              console.log('[JARVIS] Wake word match in server transcription');
              handleWakeWordDetected();
            }
          }
          break;

        case 'audio':
          playAudioBuffer(data);
          break;

        case 'toggle-voice':
          window.dispatchEvent(new CustomEvent('jarvis-auto-record'));
          break;

        case 'auth-error':
          store.addMessage({
            id: `auth-${Date.now()}`,
            role: 'system',
            text: 'Connected to JARVIS locally. No authentication needed.',
            timestamp: new Date(),
          });
          break;

        case 'rate-limited':
          store.addMessage({
            id: `rate-${Date.now()}`,
            role: 'system',
            text: data.message || 'Please wait a moment before trying again.',
            timestamp: new Date(),
          });
          break;

        case 'engines':
          console.log('[JARVIS] Engines:', data);
          break;
      }
    });

    return () => cleanup();
  }, []);

  return (
    <div className="bg-transparent w-full h-full relative">
      <JarvisOrb />
      {/* Wake word listening indicator on orb */}
      {wakeWordListening && !store.isExpanded && (
        <div className="absolute bottom-[-8px] left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2 py-[3px] rounded-full pointer-events-none select-none"
          style={{ background: 'rgba(8,12,28,0.85)', border: '1px solid var(--border-subtle)' }}>
          <div className="w-[4px] h-[4px] rounded-full" style={{ background: 'var(--accent)', boxShadow: '0 0 4px var(--accent-glow)', animation: 'orb-core-breathe 2s ease-in-out infinite' }} />
          <span className="text-[7px] font-mono tracking-[1px] uppercase" style={{ color: 'var(--accent)', opacity: 0.7 }}>
            Listening
          </span>
        </div>
      )}
    </div>
  );
}

async function playAudioBuffer(data: ArrayBuffer | Buffer) {
  try {
    const ctx = new AudioContext();
    const buffer = data instanceof ArrayBuffer ? data : new Uint8Array(data).buffer;
    const audioBuffer = await ctx.decodeAudioData(buffer);
    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);
    source.start(0);
    source.onended = () => ctx.close();
  } catch {}
}
