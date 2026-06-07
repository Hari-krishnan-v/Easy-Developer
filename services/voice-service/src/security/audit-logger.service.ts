import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

type CommandStatus = 'pending' | 'approved' | 'rejected' | 'executed' | 'failed' | 'blocked';

interface CommandLogParams {
  userId: string;
  type: string;
  command: string;
  description: string;
  status: CommandStatus;
  requiresApproval: boolean;
  result?: string;
  error?: string;
  clientIp?: string;
  socketId?: string;
}

interface ConnectionLogParams {
  userId: string;
  socketId: string;
  clientIp?: string;
  action: 'connect' | 'disconnect';
}

interface SecurityEventParams {
  userId?: string;
  socketId?: string;
  eventType:
    | 'auth_failure'
    | 'rate_limited'
    | 'blocked_command'
    | 'path_traversal_attempt'
    | 'injection_attempt'
    | 'replay_attempt'
    | 'invalid_token'
    | 'prompt_injection';
  details: string;
  severity?: 'low' | 'medium' | 'high' | 'critical';
}

@Injectable()
export class AuditLoggerService {
  private readonly logger = new Logger(AuditLoggerService.name);
  private readonly dbUrl: string;
  private logs: any[] = [];
  private flushInterval: NodeJS.Timeout;

  constructor(private readonly config: ConfigService) {
    this.dbUrl = this.config.get<string>('DATABASE_URL', '');

    // Flush buffered logs every 30 seconds
    this.flushInterval = setInterval(() => this.flush(), 30000);
  }

  onModuleDestroy() {
    clearInterval(this.flushInterval);
    this.flush();
  }

  /**
   * Log a command execution (fire-and-forget).
   */
  logCommand(params: CommandLogParams): void {
    const entry = {
      table: 'agent_commands',
      data: {
        user_id: params.userId,
        type: params.type,
        command: this.truncate(params.command, 5000),
        description: this.truncate(params.description, 500),
        status: params.status,
        requires_approval: params.requiresApproval,
        result: params.result ? this.truncate(params.result, 5000) : null,
        created_at: new Date(),
        executed_at: ['executed', 'failed'].includes(params.status) ? new Date() : null,
      },
      meta: {
        clientIp: params.clientIp,
        socketId: params.socketId,
      },
    };

    this.buffer(entry);

    // Also log to application logger for immediate visibility
    const level = params.status === 'blocked' ? 'warn' : 'log';
    this.logger[level](
      `[COMMAND] user=${params.userId} type=${params.type} status=${params.status} ` +
      `cmd="${this.truncate(params.command, 100)}" ${params.error ? `error="${params.error}"` : ''}`
    );
  }

  /**
   * Log a WebSocket connection event (fire-and-forget).
   */
  logConnection(params: ConnectionLogParams): void {
    const entry = {
      table: 'interaction_logs',
      data: {
        user_id: params.userId,
        type: 'agent_session',
        action: params.action,
        input: { socketId: params.socketId, clientIp: params.clientIp },
        created_at: new Date(),
      },
    };

    this.buffer(entry);

    this.logger.log(
      `[SESSION] user=${params.userId} action=${params.action} socket=${params.socketId} ip=${params.clientIp || 'unknown'}`
    );
  }

  /**
   * Log a security-relevant event (fire-and-forget).
   */
  logSecurityEvent(params: SecurityEventParams): void {
    const severity = params.severity || this.inferSeverity(params.eventType);

    const entry = {
      table: 'interaction_logs',
      data: {
        user_id: params.userId || 'system',
        type: 'security_event',
        action: params.eventType,
        input: {
          socketId: params.socketId,
          details: this.truncate(params.details, 2000),
          severity,
        },
        created_at: new Date(),
      },
    };

    this.buffer(entry);

    // Security events always get explicit logging
    const logLevel = severity === 'critical' || severity === 'high' ? 'error' : 'warn';
    this.logger[logLevel](
      `[SECURITY] severity=${severity} event=${params.eventType} ` +
      `user=${params.userId || 'unknown'} details="${this.truncate(params.details, 200)}"`
    );
  }

  /**
   * Get recent security events for monitoring.
   */
  getRecentSecurityEvents(limit = 50): any[] {
    return this.logs
      .filter(l => l.table === 'interaction_logs' && l.data.type === 'security_event')
      .slice(-limit)
      .map(l => ({
        timestamp: l.data.created_at,
        type: l.data.action,
        userId: l.data.user_id,
        details: l.data.input?.details,
        severity: l.data.input?.severity,
      }));
  }

  private buffer(entry: any) {
    this.logs.push(entry);
    // Keep buffer bounded
    if (this.logs.length > 10000) {
      this.logs = this.logs.slice(-5000);
    }
  }

  private async flush() {
    if (this.logs.length === 0) return;

    const toFlush = [...this.logs];
    this.logs = [];

    // In a production system, this would write to the database via Prisma.
    // For now, we keep the in-memory buffer and rely on application logging.
    // The logs are structured and ready for database insertion when PrismaService
    // is connected.
    //
    // TODO: When PrismaService is available, batch insert:
    // - agent_commands entries via prisma.agentCommand.createMany()
    // - interaction_logs entries via prisma.interactionLog.createMany()
  }

  private truncate(str: string, maxLen: number): string {
    if (!str) return '';
    return str.length > maxLen ? str.slice(0, maxLen) + '...' : str;
  }

  private inferSeverity(eventType: string): 'low' | 'medium' | 'high' | 'critical' {
    switch (eventType) {
      case 'blocked_command':
      case 'path_traversal_attempt':
      case 'injection_attempt':
      case 'prompt_injection':
        return 'high';
      case 'replay_attempt':
      case 'invalid_token':
        return 'medium';
      case 'auth_failure':
        return 'medium';
      case 'rate_limited':
        return 'low';
      default:
        return 'medium';
    }
  }
}
