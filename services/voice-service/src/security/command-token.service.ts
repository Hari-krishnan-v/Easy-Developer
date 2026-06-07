import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

interface TokenPayload {
  userId: string;
  commandType: string;
  commandHash: string;
  nonce: string;
  issuedAt: number;
  expiresAt: number;
}

@Injectable()
export class CommandTokenService {
  private readonly logger = new Logger(CommandTokenService.name);
  private readonly signingSecret: string;
  private readonly defaultExpiryMs = 5 * 60 * 1000; // 5 minutes
  private usedNonces = new Set<string>();
  private nonceCleanupInterval: NodeJS.Timeout;

  constructor(private readonly config: ConfigService) {
    // Use a dedicated secret, fall back to JWT_SECRET + suffix
    const dedicated = this.config.get<string>('COMMAND_SIGNING_SECRET', '');
    const jwtSecret = this.config.get<string>('JWT_SECRET', '');
    this.signingSecret = dedicated || (jwtSecret ? jwtSecret + ':command-signing' : '');

    if (!this.signingSecret) {
      this.logger.error('No signing secret configured! Command tokens will be insecure.');
    }

    // Clean up expired nonces every 10 minutes
    this.nonceCleanupInterval = setInterval(() => this.cleanupNonces(), 600000);
  }

  onModuleDestroy() {
    clearInterval(this.nonceCleanupInterval);
  }

  /**
   * Generate a signed approval token for a command.
   */
  generateToken(
    userId: string,
    action: { type: string; command: string },
    expiresInMs?: number,
  ): string {
    const now = Date.now();
    const nonce = crypto.randomBytes(16).toString('hex');

    const payload: TokenPayload = {
      userId,
      commandType: action.type,
      commandHash: this.hashCommand(action.command),
      nonce,
      issuedAt: now,
      expiresAt: now + (expiresInMs || this.defaultExpiryMs),
    };

    const payloadStr = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const signature = this.sign(payloadStr);

    return `${payloadStr}.${signature}`;
  }

  /**
   * Verify a command approval token.
   */
  verifyToken(
    token: string,
    userId: string,
    commandToVerify?: string,
  ): { valid: boolean; reason?: string; payload?: TokenPayload } {
    if (!token || typeof token !== 'string') {
      return { valid: false, reason: 'Missing token' };
    }

    const parts = token.split('.');
    if (parts.length !== 2) {
      return { valid: false, reason: 'Malformed token' };
    }

    const [payloadStr, signature] = parts;

    // Verify signature (constant-time comparison)
    const expectedSignature = this.sign(payloadStr);
    const sigBuf = Buffer.from(signature, 'base64url');
    const expectedBuf = Buffer.from(expectedSignature, 'base64url');

    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      this.logger.warn(`Invalid signature for command token from user ${userId}`);
      return { valid: false, reason: 'Invalid signature' };
    }

    // Decode payload
    let payload: TokenPayload;
    try {
      payload = JSON.parse(Buffer.from(payloadStr, 'base64url').toString());
    } catch {
      return { valid: false, reason: 'Corrupted payload' };
    }

    // Check expiration
    if (Date.now() > payload.expiresAt) {
      return { valid: false, reason: 'Token expired' };
    }

    // Check user match
    if (payload.userId !== userId) {
      this.logger.warn(`User mismatch: token for ${payload.userId}, used by ${userId}`);
      return { valid: false, reason: 'User mismatch' };
    }

    // Check nonce (prevent replay)
    if (this.usedNonces.has(payload.nonce)) {
      this.logger.warn(`Replay detected: nonce ${payload.nonce} already used`);
      return { valid: false, reason: 'Token already used (replay detected)' };
    }

    // Verify command hash if provided
    if (commandToVerify) {
      const expectedHash = this.hashCommand(commandToVerify);
      if (payload.commandHash !== expectedHash) {
        this.logger.warn(`Command hash mismatch for user ${userId}`);
        return { valid: false, reason: 'Command does not match token' };
      }
    }

    // Mark nonce as used
    this.usedNonces.add(payload.nonce);

    return { valid: true, payload };
  }

  private sign(data: string): string {
    return crypto
      .createHmac('sha256', this.signingSecret)
      .update(data)
      .digest('base64url');
  }

  private hashCommand(command: string): string {
    return crypto
      .createHash('sha256')
      .update(command)
      .digest('hex')
      .slice(0, 16); // Short hash is sufficient for matching
  }

  private cleanupNonces() {
    // Simple approach: clear all nonces periodically
    // Since tokens expire in 5 min, clearing every 10 min is safe
    if (this.usedNonces.size > 10000) {
      this.usedNonces.clear();
    }
  }
}
