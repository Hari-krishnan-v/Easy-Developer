import { useCallback } from 'react';
import { useAgentStore } from '@/stores/agent-store';

/**
 * Desktop agent hook — uses IPC via window.jarvis instead of direct socket.io.
 * All socket.io communication is handled in the main process (ipc-handlers.ts).
 * Events are relayed to the renderer and handled in App.tsx's onAgentEvent listener.
 */
export function useAgent() {
  const store = useAgentStore();

  const sendMessage = useCallback((text: string) => {
    if (!text.trim()) return;

    store.addMessage({
      id: `user-${Date.now()}`,
      role: 'user',
      text: text.trim(),
      timestamp: new Date(),
    });

    window.jarvis.sendMessage(text.trim());
  }, []);

  const approveCommand = useCallback((commandId: string) => {
    window.jarvis.approveCommand(commandId);
    store.removePendingCommand(commandId);
  }, []);

  const rejectCommand = useCallback((commandId: string) => {
    window.jarvis.rejectCommand(commandId);
    store.removePendingCommand(commandId);
  }, []);

  const approveFix = useCallback((id: string) => {
    window.jarvis.approveFix(id);
  }, []);

  const rejectFix = useCallback((id: string) => {
    // Dismiss locally — no server event needed
    store.removeCodeAnalysis(id);
  }, []);

  return {
    sendMessage,
    approveCommand,
    rejectCommand,
    approveFix,
    rejectFix,
  };
}
