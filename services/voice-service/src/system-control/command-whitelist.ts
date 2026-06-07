import { CommandCategory } from '@easy-developer/shared-types';

interface CommandDefinition {
  category: CommandCategory;
  pattern: RegExp;
  requiresApproval: boolean;
  description: string;
}

// Hard-blocked patterns — commands that must NEVER execute regardless of approval
export const BLOCKED_PATTERNS: RegExp[] = [
  /rm\s+(-[a-z]*f[a-z]*\s+)?\/($|\s)/i,         // rm -rf /
  /rm\s+(-[a-z]*f[a-z]*\s+)?~($|\s|\/)/i,        // rm -rf ~ or ~/
  /sudo\b/i,                                       // Any sudo
  /\bsu\s+-/i,                                     // su switch user
  /chmod\s+(-R\s+)?777\s+\//i,                     // chmod 777 /
  /mkfs\b/i,                                       // Format filesystem
  /dd\s+if=/i,                                     // Direct disk access
  /:\(\)\s*\{\s*:\s*\|\s*:\s*&\s*\}\s*;/,          // Fork bomb
  />\s*\/dev\/sd/i,                                 // Write to disk device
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
  /osascript\s+-e/i,                               // AppleScript from CLI (meta-bypass)
];

export const SAFE_COMMANDS: CommandDefinition[] = [
  // App control — safe
  { category: 'app_control', pattern: /^open\s+\w+/i, requiresApproval: false, description: 'Open an application' },
  { category: 'app_control', pattern: /^quit\s+\w+/i, requiresApproval: false, description: 'Quit an application' },

  // Music — safe
  { category: 'music', pattern: /^(play|pause|next|previous|skip)\s*(music|spotify|track|song)?/i, requiresApproval: false, description: 'Music control' },
  { category: 'music', pattern: /^(what('s| is) playing|current (track|song))/i, requiresApproval: false, description: 'Get current track' },

  // System — safe
  { category: 'system', pattern: /^(set )?volume\s+\d+/i, requiresApproval: false, description: 'Set system volume' },
  { category: 'system', pattern: /^(mute|unmute)/i, requiresApproval: false, description: 'Mute/unmute volume' },
  { category: 'system', pattern: /^notify\s+/i, requiresApproval: false, description: 'Send notification' },

  // File read — safe
  { category: 'file_read', pattern: /^(read|cat|show|display)\s+.+\.(ts|tsx|js|jsx|json|md|py|go|rs)/i, requiresApproval: false, description: 'Read a file' },
  { category: 'file_read', pattern: /^(ls|list|dir)\s+/i, requiresApproval: false, description: 'List directory' },

  // Terminal — safe (read-only)
  { category: 'terminal', pattern: /^(git status|git log|git diff|git branch|pwd|whoami|date|uptime)/i, requiresApproval: false, description: 'Read-only terminal command' },
];

export const DANGEROUS_COMMANDS: CommandDefinition[] = [
  // File write — needs approval
  { category: 'file_write', pattern: /^(write|edit|modify|create|save)\s+/i, requiresApproval: true, description: 'Write/modify a file' },

  // File delete — needs approval
  { category: 'file_delete', pattern: /^(delete|remove|rm)\s+/i, requiresApproval: true, description: 'Delete a file' },

  // Git write operations — needs approval
  { category: 'git', pattern: /^git (commit|push|pull|merge|rebase|reset|checkout|stash)/i, requiresApproval: true, description: 'Git write operation' },

  // Terminal — needs approval
  { category: 'terminal', pattern: /^(npm|pnpm|yarn|npx)\s+/i, requiresApproval: true, description: 'Package manager command' },
  { category: 'terminal', pattern: /^(kill|pkill|sudo)\s+/i, requiresApproval: true, description: 'System command' },
];

export function isCommandBlocked(input: string): { blocked: boolean; pattern?: string } {
  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(input)) {
      return { blocked: true, pattern: pattern.source };
    }
  }
  return { blocked: false };
}

export function classifyCommand(input: string): CommandDefinition | null {
  // Check blocked patterns FIRST — blocked commands are never classified
  if (isCommandBlocked(input).blocked) {
    return null;
  }

  for (const cmd of SAFE_COMMANDS) {
    if (cmd.pattern.test(input)) return cmd;
  }
  for (const cmd of DANGEROUS_COMMANDS) {
    if (cmd.pattern.test(input)) return cmd;
  }
  return null;
}
