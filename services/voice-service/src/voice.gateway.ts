import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Logger, UseGuards } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { SttService } from './stt.service';
import { TtsService } from './tts.service';
import { AgentBrainService } from './agent/agent-brain.service';
import { SystemControlService } from './system-control/system-control.service';
import { CodeWatcherService } from './code-watcher/code-watcher.service';
import { ProactiveEngineService } from './proactive/proactive-engine.service';
import { RateLimiterService } from './security/rate-limiter.service';
import { CommandTokenService } from './security/command-token.service';
import { AuditLoggerService } from './security/audit-logger.service';
import { WsAuthGuard } from './guards/ws-auth.guard';
import {
  AgentVoiceInput,
  AgentCommandApproval,
  AgentCodeFixApproval,
  AgentWatchConfig,
  AgentConfig,
} from '@easy-developer/shared-types';

@UseGuards(WsAuthGuard)
@WebSocketGateway({ cors: { origin: '*' }, namespace: '/voice' })
export class VoiceGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server: Server;
  private readonly logger = new Logger(VoiceGateway.name);
  private connectedUsers = new Map<string, Socket>();
  private pendingCommands = new Map<string, { action: any; userId: string }>();

  constructor(
    private readonly stt: SttService,
    private readonly tts: TtsService,
    private readonly agentBrain: AgentBrainService,
    private readonly systemControl: SystemControlService,
    private readonly codeWatcher: CodeWatcherService,
    private readonly proactiveEngine: ProactiveEngineService,
    private readonly rateLimiter: RateLimiterService,
    private readonly commandToken: CommandTokenService,
    private readonly auditLogger: AuditLoggerService,
  ) {
    // Wire proactive engine to broadcast to all clients
    this.proactiveEngine.onMessage((message) => {
      this.server?.emit('proactive-message', message);
    });

    // Wire code watcher to broadcast analysis
    this.codeWatcher.onAnalysis((analysis) => {
      this.server?.emit('code-analysis', analysis);
    });
  }

  handleConnection(client: Socket) {
    const userId = client.data?.userId || (client.handshake.query.userId as string) || 'anonymous';
    const clientIp = client.handshake.address;

    this.logger.log(`Client connected: ${client.id} (user: ${userId})`);
    this.connectedUsers.set(client.id, client);
    this.proactiveEngine.setConnectedUsers(this.connectedUsers.size);

    this.auditLogger.logConnection({
      userId,
      socketId: client.id,
      clientIp,
      action: 'connect',
    });

    client.emit('status', { type: 'idle' });
    client.emit('engines', {
      stt: this.stt.getEngine(),
      tts: this.tts.getEngine(),
    });

    // Send greeting
    const greeting = this.agentBrain.getGreeting(userId);
    client.emit('proactive-message', {
      id: `greeting-${Date.now()}`,
      type: 'greeting',
      title: 'JARVIS Online',
      message: greeting,
      priority: 'normal',
      timestamp: new Date().toISOString(),
    });

    client.emit('agent-state', {
      status: this.agentBrain.getStatus(userId),
      mood: this.agentBrain.getMood(userId),
    });
  }

  handleDisconnect(client: Socket) {
    const userId = client.data?.userId || 'anonymous';
    this.logger.log(`Client disconnected: ${client.id}`);
    this.connectedUsers.delete(client.id);
    this.proactiveEngine.setConnectedUsers(this.connectedUsers.size);

    this.auditLogger.logConnection({
      userId,
      socketId: client.id,
      clientIp: client.handshake.address,
      action: 'disconnect',
    });
  }

  // Emit to a specific user's socket
  emitToUser(socketId: string, event: string, data: any) {
    const socket = this.connectedUsers.get(socketId);
    if (socket) socket.emit(event, data);
  }

  // Emit to all connected clients
  emitToAll(event: string, data: any) {
    this.server.emit(event, data);
  }

  private checkRateLimit(client: Socket, action: string): boolean {
    const userId = client.data?.userId || 'anonymous';
    const result = this.rateLimiter.checkLimit(userId, action);
    if (!result.allowed) {
      client.emit('rate-limited', {
        action,
        retryAfterMs: result.retryAfterMs,
        message: 'Too many requests. Please slow down.',
      });
      this.auditLogger.logSecurityEvent({
        userId,
        socketId: client.id,
        eventType: 'rate_limited',
        details: `Rate limited on action: ${action}`,
      });
      return false;
    }
    return true;
  }

  @SubscribeMessage('audio')
  async handleAudio(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: Buffer | { audio: Buffer; source?: string },
  ) {
    if (!this.checkRateLimit(client, 'audio')) return;
    const userId = client.data?.userId || (client.handshake.query.userId as string) || 'anonymous';

    // Support both raw Buffer and { audio, source } envelope
    let audioBuffer: Buffer;
    let source: string = 'recording'; // default: intentional recording
    if (Buffer.isBuffer(data)) {
      audioBuffer = data;
    } else if (data && (data as any).audio) {
      audioBuffer = Buffer.from((data as any).audio);
      source = (data as any).source || 'recording';
    } else {
      audioBuffer = Buffer.from(data as any);
    }

    client.emit('status', { type: 'transcribing' });
    client.emit('agent-state', { status: 'listening', mood: this.agentBrain.getMood(userId) });

    const result = await this.stt.transcribe(audioBuffer);
    client.emit('transcription', result);

    // WAKE-WORD PROBE: only check for wake word, never forward to agent brain.
    // This prevents the feedback loop: wake detector → transcribe noise → agent responds → TTS → wake detector picks up TTS
    if (source === 'wake-word') {
      const lower = (result.text || '').trim().toLowerCase();
      const isWake = lower.includes('jarvis') || lower.includes('jarv') || lower.includes('jervis');
      if (isWake) {
        this.logger.log('Wake word detected in probe — signalling client');
        client.emit('wake-word-detected', { word: 'jarvis' });
      }
      client.emit('status', { type: 'idle' });
      client.emit('agent-state', { status: 'idle', mood: this.agentBrain.getMood(userId) });
      return;
    }

    // INTENTIONAL RECORDING: forward to agent brain if text was produced
    if (result.text && result.text.trim().length > 0) {
      this.logger.log(`Audio transcribed: "${result.text}" — forwarding to agent brain`);

      // Check if this is just a wake word — don't process as command
      const lower = result.text.trim().toLowerCase();
      if (lower === 'jarvis' || lower === 'jarvis.' || lower === 'hey jarvis' || lower === 'hey jarvis.') {
        this.logger.log('Wake word detected — signalling client to start recording');
        client.emit('wake-word-detected', { word: 'jarvis' });
        client.emit('status', { type: 'idle' });
        client.emit('agent-state', { status: 'idle', mood: this.agentBrain.getMood(userId) });
        return;
      }

      // Process as a voice command
      await this.handleVoiceChat(client, { text: result.text, userId } as any);
      return;
    }

    client.emit('status', { type: 'idle' });
    client.emit('agent-state', { status: 'idle', mood: this.agentBrain.getMood(userId) });
  }

  @SubscribeMessage('voice-chat')
  async handleVoiceChat(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: AgentVoiceInput,
  ) {
    if (!this.checkRateLimit(client, 'voice-chat')) return;
    const userId = client.data?.userId || data.userId || 'anonymous';

    client.emit('status', { type: 'thinking' });
    client.emit('agent-state', {
      status: 'thinking',
      mood: this.agentBrain.getMood(userId),
    });

    const result = await this.agentBrain.processInput(userId, data.text, data.conversationId);

    // Process actions
    if (result.actions && result.actions.length > 0) {
      for (const action of result.actions) {
        if (action.requiresApproval) {
          const token = this.commandToken.generateToken(userId, action);
          action.commandId = token;
          this.pendingCommands.set(token, { action, userId });

          client.emit('command-confirm', {
            commandId: token,
            type: action.type,
            command: action.command,
            description: action.description,
          });
        } else {
          // Auto-execute safe commands
          client.emit('status', { type: 'executing' });
          const execResult = await this.agentBrain.executeAction(action);
          client.emit('command-result', {
            commandId: action.commandId || `auto-${Date.now()}`,
            success: execResult.success,
            output: execResult.output,
            error: execResult.error,
          });

          this.auditLogger.logCommand({
            userId,
            type: action.type,
            command: action.command,
            description: action.description,
            status: execResult.success ? 'executed' : 'failed',
            requiresApproval: false,
            result: execResult.output,
            error: execResult.error,
            socketId: client.id,
          });
        }
      }
    }

    client.emit('ai-response', {
      text: result.text,
      mood: result.mood,
      conversationId: result.conversationId,
    });

    // TTS
    if (this.tts.isAvailable()) {
      client.emit('status', { type: 'speaking' });
      const audio = await this.tts.synthesize(result.text);
      if (audio.length > 0) {
        client.emit('audio', audio);
      }
    }

    client.emit('status', { type: 'idle' });
    client.emit('agent-state', {
      status: 'idle',
      mood: result.mood,
    });
  }

  @SubscribeMessage('approve-command')
  async handleApproveCommand(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: AgentCommandApproval,
  ) {
    if (!this.checkRateLimit(client, 'approve-command')) return;
    const userId = client.data?.userId || 'anonymous';

    // Verify HMAC token
    const pending = this.pendingCommands.get(data.commandId);
    if (!pending) {
      client.emit('command-result', {
        commandId: data.commandId,
        success: false,
        error: 'Command not found or expired',
      });
      return;
    }

    const tokenVerification = this.commandToken.verifyToken(data.commandId, userId, pending.action.command);
    if (!tokenVerification.valid) {
      this.auditLogger.logSecurityEvent({
        userId,
        socketId: client.id,
        eventType: 'invalid_token',
        details: `Token verification failed: ${tokenVerification.reason}`,
      });
      client.emit('command-result', {
        commandId: data.commandId,
        success: false,
        error: `Security verification failed: ${tokenVerification.reason}`,
      });
      return;
    }

    this.pendingCommands.delete(data.commandId);

    if (!data.approved) {
      this.auditLogger.logCommand({
        userId,
        type: pending.action.type,
        command: pending.action.command,
        description: pending.action.description,
        status: 'rejected',
        requiresApproval: true,
        socketId: client.id,
      });
      client.emit('command-result', {
        commandId: data.commandId,
        success: false,
        error: 'Command rejected by user',
      });
      return;
    }

    this.auditLogger.logCommand({
      userId,
      type: pending.action.type,
      command: pending.action.command,
      description: pending.action.description,
      status: 'approved',
      requiresApproval: true,
      socketId: client.id,
    });

    client.emit('status', { type: 'executing' });
    const result = await this.agentBrain.executeAction(pending.action);

    this.auditLogger.logCommand({
      userId,
      type: pending.action.type,
      command: pending.action.command,
      description: pending.action.description,
      status: result.success ? 'executed' : 'failed',
      requiresApproval: true,
      result: result.output,
      error: result.error,
      socketId: client.id,
    });

    client.emit('command-result', {
      commandId: data.commandId,
      success: result.success,
      output: result.output,
      error: result.error,
    });
    client.emit('status', { type: 'idle' });
  }

  @SubscribeMessage('approve-fix')
  async handleApproveFix(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: AgentCodeFixApproval,
  ) {
    // Will be implemented with code watcher in Phase 2
    client.emit('command-result', {
      commandId: data.alertId,
      success: true,
      output: data.approved ? 'Fix applied' : 'Fix dismissed',
    });
  }

  @SubscribeMessage('set-watch-paths')
  async handleSetWatchPaths(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: AgentWatchConfig,
  ) {
    this.logger.log(`Watch paths updated: ${data.paths.join(', ')}`);
    this.codeWatcher.setEnabled(data.enabled);
    if (data.enabled && data.paths.length > 0) {
      this.codeWatcher.setWatchPaths(data.paths);
    }
    client.emit('agent-state', {
      status: this.agentBrain.getStatus('anonymous'),
      mood: this.agentBrain.getMood('anonymous'),
      context: { watchPaths: data.paths, watchEnabled: data.enabled },
    });
  }

  @SubscribeMessage('clap-detected')
  async handleClapDetected(@ConnectedSocket() client: Socket) {
    this.logger.log('Clap detected — triggering briefing');
    const briefing = await this.proactiveEngine.triggerBriefing();
    client.emit('proactive-message', {
      id: `clap-${Date.now()}`,
      type: 'briefing',
      title: 'Quick Briefing',
      message: briefing,
      priority: 'normal',
      timestamp: new Date().toISOString(),
    });
  }

  @SubscribeMessage('agent-config')
  async handleAgentConfig(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: AgentConfig,
  ) {
    this.logger.log(`Agent config updated: ${JSON.stringify(data)}`);
    // Store config per user — future enhancement
  }

  @SubscribeMessage('synthesize')
  async handleSynthesize(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { text: string; voice?: string },
  ) {
    client.emit('status', { type: 'speaking' });
    const audio = await this.tts.synthesize(data.text, data.voice);
    client.emit('audio', audio);
    client.emit('status', { type: 'idle' });
  }
}
