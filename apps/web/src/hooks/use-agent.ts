'use client';

import { useEffect, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAgentStore } from '@/stores/agent-store';

const VOICE_WS_URL = process.env.NEXT_PUBLIC_VOICE_SERVICE_URL || 'http://localhost:4007';

export function useAgent() {
  const socketRef = useRef<Socket | null>(null);
  const store = useAgentStore();

  useEffect(() => {
    if (!store.isEnabled) return;

    const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;

    const socket = io(`${VOICE_WS_URL}/voice`, {
      transports: ['websocket'],
      auth: { token: token || '' },
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 30000,
      timeout: 10000,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('[JARVIS] Connected');
      store.setConnected(true);
      store.setOffline(false);
    });

    socket.on('disconnect', (reason) => {
      console.log('[JARVIS] Disconnected:', reason);
      store.setConnected(false);
    });

    socket.on('reconnect_attempt', (attempt) => {
      console.log(`[JARVIS] Reconnecting... attempt ${attempt}`);
    });

    socket.on('reconnect', () => {
      console.log('[JARVIS] Reconnected');
      store.setConnected(true);
      store.setOffline(false);
    });

    socket.on('reconnect_failed', () => {
      console.error('[JARVIS] Reconnection failed');
      store.setOffline(true);
    });

    socket.on('connect_error', (err) => {
      console.warn('[JARVIS] Connection error:', err.message);
      store.setConnected(false);
    });

    socket.on('auth-error', (data: { message: string }) => {
      console.error('[JARVIS] Auth error:', data.message);
      store.addMessage({
        id: `auth-error-${Date.now()}`,
        role: 'system',
        text: 'Authentication failed. Please log in again.',
        timestamp: new Date(),
      });
    });

    socket.on('rate-limited', (data: { action: string; retryAfterMs: number; message: string }) => {
      console.warn('[JARVIS] Rate limited:', data);
      store.addMessage({
        id: `rate-limit-${Date.now()}`,
        role: 'system',
        text: data.message,
        timestamp: new Date(),
      });
    });

    socket.on('status', (data: { type: string }) => {
      store.setStatus(data.type as any);
    });

    socket.on('agent-state', (data: { status: string; mood: string }) => {
      if (data.status) store.setStatus(data.status as any);
      if (data.mood) store.setMood(data.mood as any);
    });

    socket.on('ai-response', (data: { text: string; mood?: string; conversationId?: string }) => {
      store.addMessage({
        id: `ai-${Date.now()}`,
        role: 'assistant',
        text: data.text,
        mood: (data.mood as any) || 'neutral',
        timestamp: new Date(),
      });
      if (data.mood) store.setMood(data.mood as any);
    });

    socket.on('proactive-message', (data: any) => {
      store.addAlert({
        id: data.id,
        type: data.type,
        title: data.title,
        message: data.message,
        priority: data.priority,
        timestamp: new Date(data.timestamp),
        read: false,
      });
    });

    socket.on('command-confirm', (data: any) => {
      store.addPendingCommand({
        commandId: data.commandId,
        type: data.type,
        command: data.command,
        description: data.description,
        timestamp: new Date(),
      });
    });

    socket.on('command-result', (data: any) => {
      store.removePendingCommand(data.commandId);
      store.addMessage({
        id: `cmd-${Date.now()}`,
        role: 'system',
        text: data.success
          ? `Command executed: ${data.output || 'Success'}`
          : `Command failed: ${data.error || 'Unknown error'}`,
        timestamp: new Date(),
      });
    });

    socket.on('code-analysis', (data: any) => {
      store.addCodeAnalysis(data);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [store.isEnabled]);

  const sendMessage = useCallback(
    (text: string) => {
      if (!socketRef.current || !text.trim()) return;

      store.addMessage({
        id: `user-${Date.now()}`,
        role: 'user',
        text: text.trim(),
        timestamp: new Date(),
      });

      socketRef.current.emit('voice-chat', {
        text: text.trim(),
      });
    },
    [],
  );

  const approveCommand = useCallback((commandId: string) => {
    socketRef.current?.emit('approve-command', { commandId, approved: true });
    store.removePendingCommand(commandId);
  }, []);

  const rejectCommand = useCallback((commandId: string) => {
    socketRef.current?.emit('approve-command', { commandId, approved: false });
    store.removePendingCommand(commandId);
  }, []);

  const approveFix = useCallback((alertId: string) => {
    socketRef.current?.emit('approve-fix', { alertId, approved: true });
  }, []);

  const rejectFix = useCallback((alertId: string) => {
    socketRef.current?.emit('approve-fix', { alertId, approved: false });
  }, []);

  const notifyClap = useCallback(() => {
    socketRef.current?.emit('clap-detected');
  }, []);

  return {
    sendMessage,
    approveCommand,
    rejectCommand,
    approveFix,
    rejectFix,
    notifyClap,
    isConnected: !!socketRef.current?.connected,
  };
}
