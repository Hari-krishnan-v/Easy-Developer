import { Injectable, Logger } from '@nestjs/common';

interface RateLimitWindow {
  timestamps: number[];
  blockedUntil?: number;
}

interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
  blockDurationMs?: number;
}

const ACTION_LIMITS: Record<string, RateLimitConfig> = {
  'voice-chat': { maxRequests: 20, windowMs: 60000, blockDurationMs: 30000 },
  'approve-command': { maxRequests: 10, windowMs: 60000 },
  'audio': { maxRequests: 10, windowMs: 60000 },
  'synthesize': { maxRequests: 15, windowMs: 60000 },
  'set-watch-paths': { maxRequests: 5, windowMs: 60000 },
  'clap-detected': { maxRequests: 5, windowMs: 60000 },
  'agent-config': { maxRequests: 5, windowMs: 60000 },
  'global': { maxRequests: 60, windowMs: 60000, blockDurationMs: 60000 },
};

@Injectable()
export class RateLimiterService {
  private readonly logger = new Logger(RateLimiterService.name);
  // Map<"userId:action", RateLimitWindow>
  private windows = new Map<string, RateLimitWindow>();
  private cleanupInterval: NodeJS.Timeout;

  constructor() {
    // Cleanup stale windows every 5 minutes
    this.cleanupInterval = setInterval(() => this.cleanup(), 300000);
  }

  onModuleDestroy() {
    clearInterval(this.cleanupInterval);
  }

  /**
   * Check if a request is within rate limits.
   * Returns { allowed, retryAfterMs }.
   */
  checkLimit(userId: string, action: string): { allowed: boolean; retryAfterMs: number } {
    const now = Date.now();

    // Check action-specific limit
    const actionResult = this.checkWindow(`${userId}:${action}`, action, now);
    if (!actionResult.allowed) return actionResult;

    // Check global per-user limit
    const globalResult = this.checkWindow(`${userId}:global`, 'global', now);
    if (!globalResult.allowed) return globalResult;

    return { allowed: true, retryAfterMs: 0 };
  }

  private checkWindow(key: string, action: string, now: number): { allowed: boolean; retryAfterMs: number } {
    const config = ACTION_LIMITS[action] || ACTION_LIMITS['global'];
    let window = this.windows.get(key);

    if (!window) {
      window = { timestamps: [] };
      this.windows.set(key, window);
    }

    // Check if currently blocked
    if (window.blockedUntil && now < window.blockedUntil) {
      return { allowed: false, retryAfterMs: window.blockedUntil - now };
    }
    window.blockedUntil = undefined;

    // Remove timestamps outside the window
    window.timestamps = window.timestamps.filter(t => now - t < config.windowMs);

    // Check limit
    if (window.timestamps.length >= config.maxRequests) {
      const retryAfterMs = config.blockDurationMs ||
        (window.timestamps[0] + config.windowMs - now);

      if (config.blockDurationMs) {
        window.blockedUntil = now + config.blockDurationMs;
      }

      this.logger.warn(
        `Rate limit exceeded: user=${key.split(':')[0]}, action=${action}, ` +
        `count=${window.timestamps.length}/${config.maxRequests}`
      );

      return { allowed: false, retryAfterMs: Math.max(retryAfterMs, 1000) };
    }

    // Record this request
    window.timestamps.push(now);
    return { allowed: true, retryAfterMs: 0 };
  }

  /**
   * Get remaining requests for a user+action.
   */
  getRemaining(userId: string, action: string): number {
    const config = ACTION_LIMITS[action] || ACTION_LIMITS['global'];
    const key = `${userId}:${action}`;
    const window = this.windows.get(key);
    if (!window) return config.maxRequests;

    const now = Date.now();
    const active = window.timestamps.filter(t => now - t < config.windowMs);
    return Math.max(0, config.maxRequests - active.length);
  }

  /**
   * Reset limits for a user (e.g., on disconnect).
   */
  resetUser(userId: string) {
    for (const key of this.windows.keys()) {
      if (key.startsWith(`${userId}:`)) {
        this.windows.delete(key);
      }
    }
  }

  private cleanup() {
    const now = Date.now();
    for (const [key, window] of this.windows.entries()) {
      window.timestamps = window.timestamps.filter(t => now - t < 120000);
      if (window.timestamps.length === 0 && (!window.blockedUntil || now > window.blockedUntil)) {
        this.windows.delete(key);
      }
    }
  }
}
