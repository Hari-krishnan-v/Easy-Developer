import { Module } from '@nestjs/common';
import { InputSanitizerService } from './input-sanitizer.service';
import { CommandSandboxService } from './command-sandbox.service';
import { RateLimiterService } from './rate-limiter.service';
import { CommandTokenService } from './command-token.service';
import { AuditLoggerService } from './audit-logger.service';
import { PromptGuardService } from './prompt-guard.service';

@Module({
  providers: [
    InputSanitizerService,
    CommandSandboxService,
    RateLimiterService,
    CommandTokenService,
    AuditLoggerService,
    PromptGuardService,
  ],
  exports: [
    InputSanitizerService,
    CommandSandboxService,
    RateLimiterService,
    CommandTokenService,
    AuditLoggerService,
    PromptGuardService,
  ],
})
export class SecurityModule {}
