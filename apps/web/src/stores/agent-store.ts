import { create } from 'zustand';

export type AgentStatus = 'idle' | 'listening' | 'thinking' | 'speaking' | 'executing';
export type AgentMood = 'neutral' | 'happy' | 'focused' | 'concerned' | 'excited';

export interface AgentMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  text: string;
  mood?: AgentMood;
  timestamp: Date;
}

export interface PendingCommand {
  commandId: string;
  type: string;
  command: string;
  description: string;
  timestamp: Date;
}

export interface ProactiveAlert {
  id: string;
  type: string;
  title: string;
  message: string;
  priority: string;
  timestamp: Date;
  read: boolean;
}

export interface CodeAnalysis {
  id: string;
  filePath: string;
  issues: Array<{
    line: number;
    severity: 'info' | 'warning' | 'error';
    message: string;
    suggestion?: string;
  }>;
  suggestedFix?: string;
  diff?: string;
}

interface AgentStore {
  // State
  status: AgentStatus;
  mood: AgentMood;
  isExpanded: boolean;
  isEnabled: boolean;
  isConnected: boolean;
  isOffline: boolean;
  ollamaAvailable: boolean;
  messages: AgentMessage[];
  pendingCommands: PendingCommand[];
  proactiveAlerts: ProactiveAlert[];
  codeAnalyses: CodeAnalysis[];
  unreadCount: number;

  // Actions
  setStatus: (status: AgentStatus) => void;
  setMood: (mood: AgentMood) => void;
  togglePanel: () => void;
  setExpanded: (expanded: boolean) => void;
  setEnabled: (enabled: boolean) => void;
  setConnected: (connected: boolean) => void;
  setOffline: (offline: boolean) => void;
  setOllamaAvailable: (available: boolean) => void;
  addMessage: (message: AgentMessage) => void;
  addPendingCommand: (command: PendingCommand) => void;
  removePendingCommand: (commandId: string) => void;
  addAlert: (alert: ProactiveAlert) => void;
  dismissAlert: (alertId: string) => void;
  addCodeAnalysis: (analysis: CodeAnalysis) => void;
  removeCodeAnalysis: (id: string) => void;
  incrementUnread: () => void;
  resetUnread: () => void;
  clearMessages: () => void;
}

export const useAgentStore = create<AgentStore>((set) => ({
  status: 'idle',
  mood: 'neutral',
  isExpanded: false,
  isEnabled: true,
  isConnected: false,
  isOffline: false,
  ollamaAvailable: true,
  messages: [],
  pendingCommands: [],
  proactiveAlerts: [],
  codeAnalyses: [],
  unreadCount: 0,

  setStatus: (status) => set({ status }),
  setMood: (mood) => set({ mood }),
  togglePanel: () => set((s) => {
    const newExpanded = !s.isExpanded;
    return { isExpanded: newExpanded, unreadCount: newExpanded ? 0 : s.unreadCount };
  }),
  setExpanded: (isExpanded) => set({ isExpanded, unreadCount: isExpanded ? 0 : undefined }),
  setEnabled: (isEnabled) => set({ isEnabled }),
  setConnected: (isConnected) => set({ isConnected }),
  setOffline: (isOffline) => set({ isOffline }),
  setOllamaAvailable: (ollamaAvailable) => set({ ollamaAvailable }),
  addMessage: (message) =>
    set((s) => ({
      messages: [...s.messages, message],
      unreadCount: s.isExpanded ? s.unreadCount : s.unreadCount + 1,
    })),
  addPendingCommand: (command) =>
    set((s) => ({
      pendingCommands: [...s.pendingCommands, command],
      unreadCount: s.isExpanded ? s.unreadCount : s.unreadCount + 1,
    })),
  removePendingCommand: (commandId) =>
    set((s) => ({
      pendingCommands: s.pendingCommands.filter((c) => c.commandId !== commandId),
    })),
  addAlert: (alert) =>
    set((s) => ({
      proactiveAlerts: [alert, ...s.proactiveAlerts].slice(0, 50),
      unreadCount: s.isExpanded ? s.unreadCount : s.unreadCount + 1,
    })),
  dismissAlert: (alertId) =>
    set((s) => ({
      proactiveAlerts: s.proactiveAlerts.filter((a) => a.id !== alertId),
    })),
  addCodeAnalysis: (analysis) =>
    set((s) => ({
      codeAnalyses: [analysis, ...s.codeAnalyses].slice(0, 20),
      unreadCount: s.isExpanded ? s.unreadCount : s.unreadCount + 1,
    })),
  removeCodeAnalysis: (id) =>
    set((s) => ({
      codeAnalyses: s.codeAnalyses.filter((a) => a.id !== id),
    })),
  incrementUnread: () => set((s) => ({ unreadCount: s.unreadCount + 1 })),
  resetUnread: () => set({ unreadCount: 0 }),
  clearMessages: () => set({ messages: [], pendingCommands: [], proactiveAlerts: [], codeAnalyses: [] }),
}));
