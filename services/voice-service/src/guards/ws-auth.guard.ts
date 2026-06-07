import { CanActivate, ExecutionContext, Injectable, Logger } from '@nestjs/common';
import { WsException } from '@nestjs/websockets';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { Socket } from 'socket.io';

@Injectable()
export class WsAuthGuard implements CanActivate {
  private readonly logger = new Logger(WsAuthGuard.name);
  private readonly jwtSecret: string;

  constructor(private readonly config: ConfigService) {
    this.jwtSecret = this.config.get<string>('JWT_SECRET', '');
    if (!this.jwtSecret) {
      this.logger.error('JWT_SECRET is not configured! WebSocket auth will reject all connections.');
    }
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const client: Socket = context.switchToWs().getClient();

    try {
      const token = this.extractToken(client);

      // Allow localhost connections without token (desktop app / local dev)
      if (!token) {
        const origin = client.handshake.headers?.origin || '';
        const clientIp = client.handshake.address;
        const isLocal = clientIp === '127.0.0.1' || clientIp === '::1' || clientIp === '::ffff:127.0.0.1'
          || origin.includes('localhost') || origin.includes('127.0.0.1');

        if (isLocal) {
          client.data.userId = 'local-user';
          client.data.email = 'local@desktop';
          client.data.authenticated = true;
          this.logger.log(`Local connection allowed for ${client.id} (no token, localhost)`);
          return true;
        }

        throw new WsException('Authentication token required');
      }

      const payload = this.verifyJwt(token);
      if (!payload) {
        throw new WsException('Invalid or expired token');
      }

      // Attach verified user data to socket
      client.data.userId = payload.sub || payload.userId;
      client.data.email = payload.email;
      client.data.authenticated = true;

      return true;
    } catch (err) {
      this.logger.warn(`WS auth failed for ${client.id}: ${(err as any).message}`);
      client.emit('auth-error', { message: 'Authentication failed' });
      client.disconnect(true);
      return false;
    }
  }

  private extractToken(client: Socket): string | null {
    // Try auth object first (preferred)
    const authToken = client.handshake.auth?.token;
    if (authToken) return authToken;

    // Fall back to Authorization header
    const authHeader = client.handshake.headers?.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      return authHeader.slice(7);
    }

    // Fall back to query parameter (least preferred)
    const queryToken = client.handshake.query?.token as string;
    if (queryToken) return queryToken;

    return null;
  }

  private verifyJwt(token: string): any | null {
    try {
      // Manual JWT verification without jsonwebtoken dependency
      const parts = token.split('.');
      if (parts.length !== 3) return null;

      const [headerB64, payloadB64, signatureB64] = parts;

      // Verify signature
      const signatureInput = `${headerB64}.${payloadB64}`;
      const expectedSignature = crypto
        .createHmac('sha256', this.jwtSecret)
        .update(signatureInput)
        .digest('base64url');

      // Constant-time comparison to prevent timing attacks
      const sigBuffer = Buffer.from(signatureB64, 'base64url');
      const expectedBuffer = Buffer.from(expectedSignature, 'base64url');

      if (sigBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(sigBuffer, expectedBuffer)) {
        return null;
      }

      // Decode payload
      const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString());

      // Check expiration
      if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
        return null;
      }

      return payload;
    } catch {
      return null;
    }
  }
}
