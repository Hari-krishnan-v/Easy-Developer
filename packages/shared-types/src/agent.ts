// Agent Status & Mood
export type AgentStatus = 'idle' | 'listening' | 'thinking' | 'speaking' | 'executing';
export type AgentMood = 'neutral' | 'happy' | 'focused' | 'concerned' | 'excited';
export type CommandCategory = 'app_control' | 'music' | 'system' | 'file_read' | 'file_write' | 'file_delete' | 'git' | 'terminal';
export type CommandStatus = 'pending' | 'approved' | 'rejected' | 'executed' | 'failed';
export type AlertType = 'code_error' | 'briefing' | 'suggestion' | 'greeting' | 'reminder';
export type AlertPriority = 'low' | 'normal' | 'high' | 'urgent';
export type AlertStatus = 'pending' | 'delivered' | 'read' | 'dismissed';

// Client → Server Events
export interface AgentVoiceInput {
  text: string;
  userId?: string;
  conversationId?: string;
}

export interface AgentCommandApproval {
  commandId: string;
  approved: boolean;
}

export interface AgentCodeFixApproval {
  alertId: string;
  approved: boolean;
}

export interface AgentWatchConfig {
  paths: string[];
  enabled: boolean;
}

export interface AgentConfig {
  enabled: boolean;
  proactiveEnabled?: boolean;
  clapDetectionEnabled?: boolean;
  watchPaths?: string[];
  city?: string;
}

// Server → Client Events
export interface AgentResponse {
  text: string;
  mood: AgentMood;
  actions?: AgentAction[];
  conversationId?: string;
}

export interface AgentAction {
  type: CommandCategory;
  command: string;
  description: string;
  requiresApproval: boolean;
  commandId?: string;
}

export interface AgentProactiveMessage {
  id: string;
  type: AlertType;
  title: string;
  message: string;
  priority: AlertPriority;
  metadata?: Record<string, any>;
  timestamp: string;
}

export interface AgentCodeAnalysis {
  id: string;
  filePath: string;
  issues: CodeIssue[];
  suggestedFix?: string;
  diff?: string;
}

export interface CodeIssue {
  line: number;
  severity: 'info' | 'warning' | 'error';
  message: string;
  suggestion?: string;
}

export interface CommandConfirmation {
  commandId: string;
  type: CommandCategory;
  command: string;
  description: string;
}

export interface CommandResult {
  commandId: string;
  success: boolean;
  output?: string;
  error?: string;
}

export interface AgentStateUpdate {
  status: AgentStatus;
  mood: AgentMood;
  context?: Record<string, any>;
}
