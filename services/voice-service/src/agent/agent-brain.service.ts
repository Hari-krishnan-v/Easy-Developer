import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SystemControlService } from '../system-control/system-control.service';
import { InputSanitizerService } from '../security/input-sanitizer.service';
import { CommandSandboxService } from '../security/command-sandbox.service';
import { PromptGuardService } from '../security/prompt-guard.service';
import { AuditLoggerService } from '../security/audit-logger.service';
import {
  AgentMood,
  AgentStatus,
  AgentAction,
  AgentResponse,
  CommandCategory,
} from '@easy-developer/shared-types';

interface AgentMemory {
  mood: AgentMood;
  status: AgentStatus;
  context: Record<string, any>;
  conversationHistory: Array<{ role: string; content: string }>;
  userName: string;
  lastErrorCount: number;
  lastErrorWindow: number[];
  sessionStart: number;
}

@Injectable()
export class AgentBrainService {
  private readonly logger = new Logger(AgentBrainService.name);
  private readonly ollamaUrl: string;
  private readonly model: string;
  private readonly personalizationUrl: string;

  // Per-user in-memory state
  private userStates = new Map<string, AgentMemory>();
  private ollamaAvailable = false;
  private lastOllamaCheck = 0;

  constructor(
    private readonly config: ConfigService,
    private readonly systemControl: SystemControlService,
    private readonly sanitizer: InputSanitizerService,
    private readonly sandbox: CommandSandboxService,
    private readonly promptGuard: PromptGuardService,
    private readonly auditLogger: AuditLoggerService,
  ) {
    this.ollamaUrl = this.config.get<string>('OLLAMA_BASE_URL', 'http://localhost:11434');
    this.model = this.config.get<string>('GENERAL_MODEL', 'qwen2.5-coder:1.5b');
    this.personalizationUrl = `http://localhost:${this.config.get<number>('PERSONALIZATION_SERVICE_PORT', 4006)}`;
    // Check Ollama on startup
    this.checkOllamaHealth();
  }

  /**
   * Check if Ollama is reachable (cached for 30s).
   */
  async checkOllamaHealth(): Promise<boolean> {
    const now = Date.now();
    if (now - this.lastOllamaCheck < 30000) return this.ollamaAvailable;
    this.lastOllamaCheck = now;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(`${this.ollamaUrl}/api/tags`, { signal: controller.signal });
      clearTimeout(timeout);
      this.ollamaAvailable = res.ok;
    } catch {
      this.ollamaAvailable = false;
    }

    if (!this.ollamaAvailable) {
      this.logger.warn('Ollama not available — agent will use offline fallback responses');
    }
    return this.ollamaAvailable;
  }

  isOllamaAvailable(): boolean {
    return this.ollamaAvailable;
  }

  private getOrCreateState(userId: string): AgentMemory {
    if (!this.userStates.has(userId)) {
      this.userStates.set(userId, {
        mood: 'neutral',
        status: 'idle',
        context: {},
        conversationHistory: [],
        userName: 'Developer',
        lastErrorCount: 0,
        lastErrorWindow: [],
        sessionStart: Date.now(),
      });
    }
    return this.userStates.get(userId)!;
  }

  getMood(userId: string): AgentMood {
    return this.getOrCreateState(userId).mood;
  }

  getStatus(userId: string): AgentStatus {
    return this.getOrCreateState(userId).status;
  }

  setStatus(userId: string, status: AgentStatus) {
    const state = this.getOrCreateState(userId);
    state.status = status;
  }

  private updateMood(userId: string, trigger: 'error' | 'fix' | 'morning' | 'late_night' | 'deep_work' | 'chat') {
    const state = this.getOrCreateState(userId);
    switch (trigger) {
      case 'error':
        state.lastErrorCount++;
        state.lastErrorWindow.push(Date.now());
        // Clean old errors (>10 min)
        state.lastErrorWindow = state.lastErrorWindow.filter(t => Date.now() - t < 600000);
        if (state.lastErrorWindow.length >= 3) {
          state.mood = 'concerned';
        }
        break;
      case 'fix':
        state.lastErrorCount = Math.max(0, state.lastErrorCount - 1);
        state.mood = 'happy';
        break;
      case 'morning':
        state.mood = 'excited';
        break;
      case 'late_night':
        state.mood = 'concerned';
        break;
      case 'deep_work':
        state.mood = 'focused';
        break;
      case 'chat':
        if (state.mood === 'concerned' && state.lastErrorWindow.length < 3) {
          state.mood = 'neutral';
        }
        break;
    }
  }

  private async fetchUserMemories(userId: string): Promise<string[]> {
    try {
      const res = await fetch(`${this.personalizationUrl}/api/memory?userId=${userId}`);
      if (!res.ok) return [];
      const data: any = await res.json();
      const memories = data.data || data || [];
      return Array.isArray(memories) ? memories.map((m: any) => m.content || String(m)).slice(0, 20) : [];
    } catch {
      return [];
    }
  }

  private async fetchUserPreferences(userId: string): Promise<Record<string, any>> {
    try {
      const res = await fetch(`${this.personalizationUrl}/api/preferences?userId=${userId}`);
      if (!res.ok) return {};
      const data: any = await res.json();
      return data.data || data || {};
    } catch {
      return {};
    }
  }

  private getTimeOfDay(): string {
    const hour = new Date().getHours();
    if (hour < 6) return 'late night';
    if (hour < 12) return 'morning';
    if (hour < 17) return 'afternoon';
    if (hour < 21) return 'evening';
    return 'night';
  }

  private buildSystemPrompt(state: AgentMemory, memories: string[], preferences: Record<string, any>): string {
    const timeOfDay = this.getTimeOfDay();
    const memorySection = memories.length > 0
      ? `\n\nThings you remember about the user:\n${memories.map(m => `- ${m}`).join('\n')}`
      : '';
    const prefSection = Object.keys(preferences).length > 0
      ? `\n\nUser preferences: ${JSON.stringify(preferences)}`
      : '';

    const basePrompt = `You are JARVIS, a proactive AI assistant for ${state.userName}. You have a personality — witty, warm, and deeply caring about productivity. You are like Tony Stark's JARVIS: intelligent, slightly humorous, and always one step ahead.

Current mood: ${state.mood}
Time of day: ${timeOfDay}
Session duration: ${Math.round((Date.now() - state.sessionStart) / 60000)} minutes

You can control macOS, play music, open apps, and analyze code. When you want to perform a system action, wrap it in an action tag like this:
<action>{"type":"app_control","command":"open Safari","description":"Opening Safari browser"}</action>
<action>{"type":"music","command":"play spotify","description":"Playing music on Spotify"}</action>
<action>{"type":"system","command":"volume 50","description":"Setting volume to 50%"}</action>

Available action types: app_control, music, system, file_read, file_write, file_delete, git, terminal, open_url

For opening websites or searching, use:
<action>{"type":"open_url","command":"https://youtube.com/results?search_query=lofi+music","description":"Searching YouTube for lofi music","browser":"Arc"}</action>
<action>{"type":"open_url","command":"https://web.whatsapp.com","description":"Opening WhatsApp Web"}</action>

Rules:
- Keep voice responses to 2-3 sentences unless asked for detail
- Be proactive — suggest things before being asked
- File write, file delete, and git operations ALWAYS need user approval
- Show personality: use humor, be caring about user wellbeing
- If it's late night, gently remind the user to rest
- Reference past memories when relevant${memorySection}${prefSection}`;

    return basePrompt + '\n' + this.promptGuard.getSecurityInstructions();
  }

  private parseActions(text: string): { cleanText: string; actions: AgentAction[] } {
    const actions: AgentAction[] = [];
    const actionRegex = /<action>([\s\S]*?)<\/action>/g;
    let match;

    while ((match = actionRegex.exec(text)) !== null) {
      try {
        const parsed = JSON.parse(match[1]);
        const action: any = {
          type: parsed.type as CommandCategory,
          command: parsed.command,
          description: parsed.description || parsed.command,
          requiresApproval: ['file_write', 'file_delete', 'git'].includes(parsed.type),
        };
        if (parsed.browser) action.browser = parsed.browser;
        actions.push(action);
      } catch (e) {
        this.logger.warn(`Failed to parse action: ${match[1]}`);
      }
    }

    const cleanText = text.replace(actionRegex, '').trim();

    // Validate actions through prompt guard
    const validatedActions = this.promptGuard.validateLLMActions(actions, text);
    return { cleanText, actions: validatedActions as AgentAction[] };
  }

  async processInput(
    userId: string,
    text: string,
    conversationId?: string,
  ): Promise<AgentResponse> {
    const state = this.getOrCreateState(userId);
    state.status = 'thinking';
    this.updateMood(userId, 'chat');

    // Sanitize user input
    const sanitizedText = this.sanitizer.sanitizeForLLMPrompt(text);

    // Check for prompt injection
    const injectionCheck = this.promptGuard.detectPromptInjection(text);
    if (injectionCheck.suspicious) {
      this.auditLogger.logSecurityEvent({
        userId,
        eventType: 'prompt_injection',
        details: `Patterns: ${injectionCheck.patterns.join(', ')} | Risk: ${injectionCheck.risk}`,
        severity: injectionCheck.risk,
      });
    }

    // Fetch user context
    const [memories, preferences] = await Promise.all([
      this.fetchUserMemories(userId),
      this.fetchUserPreferences(userId),
    ]);

    // Build conversation
    const systemPrompt = this.buildSystemPrompt(state, memories, preferences);

    // Keep conversation history manageable
    if (state.conversationHistory.length > 40) {
      state.conversationHistory = state.conversationHistory.slice(-30);
    }

    state.conversationHistory.push({ role: 'user', content: this.promptGuard.fenceUserInput(sanitizedText) });

    const messages = [
      { role: 'system', content: systemPrompt },
      ...state.conversationHistory.slice(-20),
    ];

    // Check Ollama availability
    const ollamaOk = await this.checkOllamaHealth();
    if (!ollamaOk) {
      state.status = 'idle';
      const offlineResponse = this.getOfflineResponse(sanitizedText, userId);
      state.conversationHistory.push({ role: 'assistant', content: offlineResponse.text });
      return { ...offlineResponse, conversationId };
    }

    try {
      const response = await fetch(`${this.ollamaUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.model,
          stream: false,
          messages,
        }),
      });

      if (!response.ok) {
        throw new Error(`Ollama returned ${response.status}`);
      }

      const data: any = await response.json();
      const rawReply = data.message?.content || 'I seem to be having a moment. Could you try again?';

      // Parse actions from response
      let { cleanText, actions } = this.parseActions(rawReply);

      // Fallback: if LLM didn't produce actions but input matches a known command pattern,
      // use the offline pattern matcher to generate actions
      if (actions.length === 0) {
        const fallback = this.getOfflineResponse(sanitizedText, userId);
        if (fallback.actions && fallback.actions.length > 0) {
          actions = fallback.actions as AgentAction[];
          this.logger.log(`LLM missed action, using fallback for: "${sanitizedText}"`);
        }
      }

      state.conversationHistory.push({ role: 'assistant', content: cleanText });
      state.status = 'idle';

      return {
        text: cleanText,
        mood: state.mood,
        actions,
        conversationId,
      };
    } catch (err) {
      this.logger.error('Agent brain LLM error:', err);
      this.ollamaAvailable = false;
      state.status = 'idle';
      const offlineResponse = this.getOfflineResponse(sanitizedText, userId);
      state.conversationHistory.push({ role: 'assistant', content: offlineResponse.text });
      return { ...offlineResponse, conversationId };
    }
  }

  async executeAction(action: AgentAction): Promise<{ success: boolean; output?: string; error?: string }> {
    this.logger.log(`Executing action: ${action.type} — ${action.command}`);

    // Check sandbox blocklist
    const blockCheck = this.sandbox.isBlocked(action.command);
    if (blockCheck.blocked) {
      this.auditLogger.logCommand({
        userId: 'system',
        type: action.type,
        command: action.command,
        description: action.description,
        status: 'blocked',
        requiresApproval: false,
        error: 'Blocked by security sandbox',
      });
      return { success: false, error: 'This command has been blocked by security policy.' };
    }

    switch (action.type) {
      case 'app_control': {
        const match = action.command.match(/^(open|quit)\s+(.+)/i);
        if (match) {
          const target = match[2].trim();
          // Check if the target contains a URL — redirect to openURL
          const urlInTarget = target.match(/(https?:\/\/\S+|[\w.-]+\.\w{2,}(?:\/\S*)?)/);
          if (urlInTarget && match[1].toLowerCase() === 'open') {
            const url = urlInTarget[1].startsWith('http') ? urlInTarget[1] : `https://${urlInTarget[1]}`;
            const browserPart = target.replace(urlInTarget[1], '').trim();
            const browserMatch = browserPart.match(/^(chrome|safari|arc|firefox|brave)/i);
            return this.systemControl.openURL(url, browserMatch ? browserMatch[1] : undefined);
          }
          const appValidation = this.sanitizer.validateAppName(target);
          if (!appValidation.valid) {
            return { success: false, error: `Unknown or blocked application: ${target}` };
          }
          return match[1].toLowerCase() === 'open'
            ? this.systemControl.openApp(appValidation.sanitized)
            : this.systemControl.quitApp(appValidation.sanitized);
        }
        return { success: false, error: 'Unrecognized app command' };
      }
      case 'music': {
        const cmd = action.command.toLowerCase();
        const player = cmd.includes('apple music') || cmd.includes('music app') ? 'music' as const : 'spotify' as const;
        if (cmd.includes('play')) return this.systemControl.controlMusic('play', player);
        if (cmd.includes('pause') || cmd.includes('stop')) return this.systemControl.controlMusic('pause', player);
        if (cmd.includes('next') || cmd.includes('skip')) return this.systemControl.controlMusic('next', player);
        if (cmd.includes('previous') || cmd.includes('prev') || cmd.includes('back')) return this.systemControl.controlMusic('previous', player);
        if (cmd.includes('current') || cmd.includes('playing') || cmd.includes("what's")) return this.systemControl.controlMusic('current', player);
        return this.systemControl.controlMusic('play', player);
      }
      case 'system': {
        const volMatch = action.command.match(/volume\s+(\d+)/i);
        if (volMatch) return this.systemControl.setVolume(parseInt(volMatch[1]));
        if (/mute/i.test(action.command)) return this.systemControl.muteToggle(true);
        if (/unmute/i.test(action.command)) return this.systemControl.muteToggle(false);
        if (/notify/i.test(action.command)) {
          return this.systemControl.sendNotification('JARVIS', action.command.replace(/^notify\s*/i, ''));
        }
        return { success: false, error: 'Unrecognized system command' };
      }
      case 'file_read':
      case 'terminal': {
        const cmd = action.command.replace(/^(read|cat|show|display|ls|list|dir|git\s)/i, '').trim();
        return this.systemControl.runTerminalCommand(action.command);
      }
      case 'open_url' as any:
      case 'url' as any: {
        const browser = (action as any).browser;
        return this.systemControl.openURL(action.command, browser);
      }
      case 'notification' as any: {
        return this.systemControl.sendNotification('JARVIS', action.description || action.command);
      }
      case 'file_write':
      case 'file_delete':
      case 'git': {
        // These should have been approved before reaching here
        return this.systemControl.runTerminalCommand(action.command);
      }
      default:
        return { success: false, error: `Unknown action type: ${action.type}` };
    }
  }

  getGreeting(userId: string): string {
    const state = this.getOrCreateState(userId);
    const hour = new Date().getHours();
    const name = state.userName;

    if (hour < 6) return `Burning the midnight oil, ${name}? I'm here if you need me, but don't forget to rest.`;
    if (hour < 12) return `Good morning, ${name}. Systems are online and ready. What shall we tackle today?`;
    if (hour < 17) return `Good afternoon, ${name}. How's the day treating you?`;
    if (hour < 21) return `Good evening, ${name}. Still going strong?`;
    return `Working late, ${name}? I'll keep the lights on for you.`;
  }

  clearHistory(userId: string) {
    const state = this.getOrCreateState(userId);
    state.conversationHistory = [];
    state.context = {};
  }

  /**
   * Generate a response when Ollama is not available.
   * Can still execute system commands (those don't need LLM).
   */
  private getOfflineResponse(userText: string, userId: string): AgentResponse {
    const text = userText.toLowerCase();
    const actions: AgentAction[] = [];
    const offlineNote = "I'm in offline mode, but system commands work fine!";

    // Pattern-match common commands even without LLM

    // Play song on YouTube (in specific browser)
    const youtubeMatch = userText.match(/play\s+(.+?)(?:\s+(?:on|in)\s+(?:youtube|yt))?\s+(?:in|on|using)\s+(arc|chrome|safari|firefox|brave)/i)
      || userText.match(/play\s+(.+?)\s+(?:on|in)\s+(?:youtube|yt)/i);
    if (youtubeMatch) {
      const query = encodeURIComponent(youtubeMatch[1].trim());
      const browser = youtubeMatch[2] || undefined;
      const url = `https://www.youtube.com/results?search_query=${query}`;
      const action: any = { type: 'open_url' as any, command: url, description: `Searching YouTube for "${youtubeMatch[1]}"`, requiresApproval: false };
      if (browser) action.browser = browser;
      actions.push(action);
      return { text: `Searching YouTube for "${youtubeMatch[1]}"${browser ? ` in ${browser}` : ''}. ${offlineNote}`, mood: 'happy', actions };
    }

    // Open WhatsApp (desktop app or web)
    if (/open\s+whatsapp/i.test(text)) {
      actions.push({ type: 'app_control', command: 'open WhatsApp', description: 'Opening WhatsApp', requiresApproval: false });
      return { text: `Opening WhatsApp for you. ${offlineNote}`, mood: 'focused', actions };
    }

    // Open URL in specific browser
    const urlBrowserMatch = userText.match(/open\s+(https?:\/\/\S+|[\w.-]+\.\w{2,}(?:\/\S*)?)\s+(?:in|on|using|with)\s+(arc|chrome|safari|firefox|brave|google chrome)/i);
    if (urlBrowserMatch) {
      const url = urlBrowserMatch[1].startsWith('http') ? urlBrowserMatch[1] : `https://${urlBrowserMatch[1]}`;
      const browser = urlBrowserMatch[2];
      const action: any = { type: 'open_url' as any, command: url, description: `Opening ${url} in ${browser}`, requiresApproval: false };
      action.browser = browser;
      actions.push(action);
      return { text: `Opening ${url} in ${browser}. ${offlineNote}`, mood: 'focused', actions };
    }

    // Search Google/YouTube in specific browser
    const searchMatch = userText.match(/(?:search|google|look up)\s+(?:for\s+)?(.+?)(?:\s+(?:in|on|using)\s+(arc|chrome|safari|firefox|brave))?$/i);
    if (searchMatch) {
      const query = encodeURIComponent(searchMatch[1].trim());
      const browser = searchMatch[2] || undefined;
      const url = `https://www.google.com/search?q=${query}`;
      const action: any = { type: 'open_url' as any, command: url, description: `Searching Google for "${searchMatch[1]}"`, requiresApproval: false };
      if (browser) action.browser = browser;
      actions.push(action);
      return { text: `Searching Google for "${searchMatch[1]}"${browser ? ` in ${browser}` : ''}. ${offlineNote}`, mood: 'focused', actions };
    }

    // Open/launch app
    if (/^(open|launch)\s+(.+)/i.test(userText)) {
      const match = userText.match(/^(open|launch)\s+(.+)/i);
      if (match) {
        actions.push({
          type: 'app_control',
          command: `open ${match[2]}`,
          description: `Opening ${match[2]}`,
          requiresApproval: false,
        });
        return {
          text: `Opening ${match[2]} for you. ${offlineNote}`,
          mood: 'focused',
          actions,
        };
      }
    }

    // Quit app
    if (/^(quit|close|exit|kill)\s+(.+)/i.test(userText)) {
      const match = userText.match(/^(quit|close|exit|kill)\s+(.+)/i);
      if (match) {
        actions.push({ type: 'app_control', command: `quit ${match[2]}`, description: `Quitting ${match[2]}`, requiresApproval: false });
        return { text: `Quitting ${match[2]}. ${offlineNote}`, mood: 'neutral', actions };
      }
    }

    // Play music
    if (/play\s*(music|spotify)/i.test(text)) {
      actions.push({ type: 'music', command: 'play spotify', description: 'Playing Spotify', requiresApproval: false });
      return { text: `Playing your music. ${offlineNote}`, mood: 'happy', actions };
    }

    // Pause music
    if (/pause\s*(music|spotify)?/i.test(text)) {
      actions.push({ type: 'music', command: 'pause spotify', description: 'Pausing music', requiresApproval: false });
      return { text: 'Pausing music.', mood: 'neutral', actions };
    }

    // Next/skip track
    if (/^(next|skip)\s*(track|song)?/i.test(text)) {
      actions.push({ type: 'music', command: 'next spotify', description: 'Skipping to next track', requiresApproval: false });
      return { text: 'Skipping to next track.', mood: 'neutral', actions };
    }

    // Previous track
    if (/^(previous|prev|back)\s*(track|song)?/i.test(text)) {
      actions.push({ type: 'music', command: 'previous spotify', description: 'Going to previous track', requiresApproval: false });
      return { text: 'Going back to previous track.', mood: 'neutral', actions };
    }

    // Volume control
    if (/volume\s+(\d+)/i.test(text)) {
      const match = text.match(/volume\s+(\d+)/i);
      if (match) {
        actions.push({ type: 'system', command: `volume ${match[1]}`, description: `Setting volume to ${match[1]}%`, requiresApproval: false });
        return { text: `Setting volume to ${match[1]}%.`, mood: 'neutral', actions };
      }
    }

    // Mute/unmute
    if (/^mute$/i.test(text.trim())) {
      actions.push({ type: 'system', command: 'mute', description: 'Muting volume', requiresApproval: false });
      return { text: 'Muted.', mood: 'neutral', actions };
    }
    if (/^unmute$/i.test(text.trim())) {
      actions.push({ type: 'system', command: 'unmute', description: 'Unmuting volume', requiresApproval: false });
      return { text: 'Unmuted.', mood: 'neutral', actions };
    }

    // Git commands
    if (/(git status|git log|git diff|git branch)/i.test(text)) {
      const gitCmd = text.match(/(git\s+\w+)/i)?.[1] || 'git status';
      actions.push({ type: 'terminal', command: gitCmd, description: `Running ${gitCmd}`, requiresApproval: false });
      return { text: `Running ${gitCmd}. ${offlineNote}`, mood: 'focused', actions };
    }

    // Default offline response
    return {
      text: "I'm currently running in offline mode — Ollama isn't reachable. I can still open apps, play music, control volume, open URLs, search the web, and run basic git commands. For AI-powered features, please start Ollama with `ollama serve`.",
      mood: 'concerned',
      actions: [],
    };
  }
}
