import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { execFile } from 'child_process';
import { promisify } from 'util';
import * as path from 'path';
import { InputSanitizerService } from './input-sanitizer.service';

const execFileAsync = promisify(execFile);

// Hard-blocked patterns that should NEVER execute
const BLOCKED_PATTERNS = [
  /rm\s+(-[a-z]*f[a-z]*\s+)?\/($|\s)/i,         // rm -rf /
  /rm\s+(-[a-z]*f[a-z]*\s+)?~($|\s|\/)/i,        // rm -rf ~ or ~/
  /sudo\b/i,                                       // Any sudo
  /\bsu\s+-/i,                                     // su switch user
  /chmod\s+(-R\s+)?777\s+\//i,                     // chmod 777 /
  /mkfs\b/i,                                       // Format filesystem
  /dd\s+if=/i,                                     // Direct disk access
  /:\(\)\s*\{\s*:\s*\|\s*:\s*&\s*\}\s*;/,          // Fork bomb
  />\s*\/dev\/sd/i,                                 // Write to disk device
  />\s*\/dev\/null\s*2>&1\s*</i,                    // Suspicious redirect chains
  /\bcurl\b.*\|\s*(ba)?sh/i,                       // curl pipe to shell
  /\bwget\b.*\|\s*(ba)?sh/i,                       // wget pipe to shell
  /\beval\b/i,                                     // eval execution
  /\bexec\b\s+/i,                                  // exec replacement
  /python[23]?\s+-c/i,                              // python inline execution
  /node\s+-e/i,                                     // node inline execution
  /perl\s+-e/i,                                     // perl inline execution
  /ruby\s+-e/i,                                     // ruby inline execution
  /\bphp\s+-r/i,                                   // php inline execution
  />\s*\/etc\//i,                                   // Write to /etc
  />\s*\/usr\//i,                                   // Write to /usr
  />\s*\/System\//i,                                // Write to /System
  /\bkillall\b/i,                                  // Kill all processes
  /\bpkill\s+-9/i,                                 // Force kill
  /\bshutdown\b/i,                                 // System shutdown
  /\breboot\b/i,                                   // System reboot
  /launchctl\s+(load|unload|remove)/i,             // Service manipulation
  /defaults\s+write/i,                             // macOS defaults modification
  /networksetup/i,                                 // Network configuration
  /scutil/i,                                       // System configuration
  /dscl\b/i,                                       // Directory service (user management)
  /\bopen\s+.*-a\s+Terminal.*--args/i,             // Terminal with args (bypass)
  /osascript\s+-e/i,                               // AppleScript from CLI (meta-bypass)
];

// Allowed read-only terminal commands (exact prefixes)
const READONLY_COMMAND_PREFIXES = [
  'git status', 'git log', 'git diff', 'git branch', 'git remote', 'git show', 'git stash list',
  'ls ', 'ls\n', 'pwd', 'whoami', 'date', 'uptime', 'uname',
  'cat ', 'head ', 'tail ', 'wc ',
  'which ', 'where ', 'type ',
  'node --version', 'npm --version', 'pnpm --version',
  'echo ',
];

export interface SandboxOptions {
  timeout?: number;
  maxBuffer?: number;
  cwd?: string;
  allowWrite?: boolean;
}

export interface SandboxResult {
  success: boolean;
  output?: string;
  error?: string;
  blocked?: boolean;
  reason?: string;
}

@Injectable()
export class CommandSandboxService {
  private readonly logger = new Logger(CommandSandboxService.name);
  private readonly maxTimeout: number;
  private readonly maxBuffer: number;
  private readonly projectRoot: string;
  private readonly allowedPaths: string[];

  constructor(
    private readonly config: ConfigService,
    private readonly sanitizer: InputSanitizerService,
  ) {
    this.maxTimeout = this.config.get<number>('AGENT_MAX_COMMAND_TIMEOUT', 10000);
    this.maxBuffer = 512 * 1024; // 512KB
    this.projectRoot = process.cwd();
    const pathsEnv = this.config.get<string>('AGENT_ALLOWED_PATHS', '');
    this.allowedPaths = pathsEnv
      ? pathsEnv.split(',').map(p => path.resolve(p.trim()))
      : [this.projectRoot];
  }

  /**
   * Check if a command is blocked (dangerous).
   */
  isBlocked(command: string): { blocked: boolean; pattern?: string } {
    for (const pattern of BLOCKED_PATTERNS) {
      if (pattern.test(command)) {
        return { blocked: true, pattern: pattern.source };
      }
    }
    return { blocked: false };
  }

  /**
   * Check if a command is read-only (safe to auto-execute).
   */
  isReadOnly(command: string): boolean {
    const trimmed = command.trim().toLowerCase();
    return READONLY_COMMAND_PREFIXES.some(prefix =>
      trimmed === prefix.trim() || trimmed.startsWith(prefix)
    );
  }

  /**
   * Validate a file path for operations.
   */
  validatePath(filePath: string): string | null {
    return this.sanitizer.validatePath(filePath, this.allowedPaths);
  }

  /**
   * Execute a command in a sandboxed environment.
   */
  async execute(command: string, options: SandboxOptions = {}): Promise<SandboxResult> {
    // Check blocklist first
    const blockCheck = this.isBlocked(command);
    if (blockCheck.blocked) {
      this.logger.warn(`BLOCKED dangerous command: "${command}" (pattern: ${blockCheck.pattern})`);
      return {
        success: false,
        blocked: true,
        reason: `Command blocked by security policy: matches dangerous pattern`,
        error: 'This command has been blocked for security reasons.',
      };
    }

    // Validate command length
    if (command.length > 2000) {
      return { success: false, blocked: true, reason: 'Command too long', error: 'Command exceeds maximum length.' };
    }

    // Check for chained commands (multiple commands via ;, &&, ||)
    if (!options.allowWrite && /[;&|]{1,2}/.test(command)) {
      // For read-only context, don't allow command chaining
      if (!this.isReadOnly(command)) {
        return {
          success: false,
          blocked: true,
          reason: 'Command chaining not allowed in read-only mode',
          error: 'Multiple chained commands are not permitted.',
        };
      }
    }

    const timeout = Math.min(options.timeout || this.maxTimeout, 30000); // Hard cap at 30s
    const cwd = options.cwd || this.projectRoot;

    try {
      // Use execFile with explicit bash to avoid shell interpretation issues
      // Split into bash -c "command" to maintain compatibility
      const { stdout, stderr } = await execFileAsync(
        '/bin/bash',
        ['-c', command],
        {
          timeout,
          maxBuffer: this.maxBuffer,
          cwd,
          env: {
            ...this.getSafeEnv(),
            HOME: process.env.HOME,
            USER: process.env.USER,
          },
          killSignal: 'SIGKILL', // Force kill on timeout
        },
      );

      return {
        success: true,
        output: (stdout || '').slice(0, 10000), // Cap output size
        error: stderr ? stderr.slice(0, 2000) : undefined,
      };
    } catch (err: any) {
      if (err.killed) {
        return { success: false, error: 'Command timed out and was terminated.' };
      }
      return {
        success: false,
        output: err.stdout?.slice(0, 5000),
        error: (err.stderr || err.message || 'Command execution failed').slice(0, 2000),
      };
    }
  }

  /**
   * Execute AppleScript in sandbox.
   */
  async executeAppleScript(script: string): Promise<SandboxResult> {
    if (script.length > 5000) {
      return { success: false, blocked: true, reason: 'Script too long' };
    }

    // Check for dangerous AppleScript patterns
    if (/do\s+shell\s+script/i.test(script)) {
      this.logger.warn('Blocked AppleScript with shell execution');
      return {
        success: false,
        blocked: true,
        reason: 'AppleScript shell execution not allowed',
        error: 'AppleScript containing "do shell script" is blocked.',
      };
    }

    try {
      const { stdout, stderr } = await execFileAsync(
        'osascript',
        ['-e', script],
        {
          timeout: Math.min(this.maxTimeout, 15000),
          maxBuffer: this.maxBuffer,
          killSignal: 'SIGKILL',
        },
      );
      return { success: true, output: stdout?.trim() };
    } catch (err: any) {
      return { success: false, error: err.message?.slice(0, 1000) };
    }
  }

  /**
   * Get a safe, minimal environment for child processes.
   */
  private getSafeEnv(): Record<string, string> {
    return {
      PATH: '/usr/local/bin:/usr/bin:/bin:/opt/homebrew/bin',
      LANG: 'en_US.UTF-8',
      TERM: 'xterm-256color',
    };
  }
}
