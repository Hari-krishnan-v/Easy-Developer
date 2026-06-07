import { Injectable, Logger } from '@nestjs/common';

// Known safe macOS applications
const ALLOWED_APPS = new Set([
  'safari', 'finder', 'terminal', 'iterm', 'iterm2',
  'spotify', 'music', 'apple music',
  'visual studio code', 'code', 'vscode', 'vs code',
  'xcode', 'sublime text', 'atom', 'cursor', 'zed',
  'chrome', 'google chrome', 'firefox', 'brave browser', 'arc',
  'slack', 'discord', 'telegram', 'messages', 'whatsapp', 'zoom',
  'mail', 'calendar', 'notes', 'reminders',
  'preview', 'photos', 'quicktime player',
  'system preferences', 'system settings',
  'activity monitor', 'console', 'keychain access',
  'textedit', 'calculator', 'dictionary',
  'postman', 'insomnia', 'docker', 'docker desktop',
  'figma', 'sketch', 'notion', 'obsidian', 'linear',
  'warp', 'alacritty', 'hyper', 'kitty', 'ghostty',
  'teams', 'microsoft teams', 'microsoft word', 'microsoft excel',
  'microsoft powerpoint', 'pages', 'numbers', 'keynote',
]);

// Map common aliases to actual macOS application names
const APP_NAME_ALIASES: Record<string, string> = {
  'chrome': 'Google Chrome',
  'vscode': 'Visual Studio Code',
  'vs code': 'Visual Studio Code',
  'code': 'Visual Studio Code',
  'iterm': 'iTerm',
  'iterm2': 'iTerm',
  'apple music': 'Music',
  'brave': 'Brave Browser',
  'brave browser': 'Brave Browser',
  'teams': 'Microsoft Teams',
  'word': 'Microsoft Word',
  'excel': 'Microsoft Excel',
  'powerpoint': 'Microsoft PowerPoint',
};

// Dangerous shell metacharacters
const SHELL_METACHAR_REGEX = /[;&|`$(){}[\]<>\\!#~\n\r\x00]/g;

// Known prompt injection patterns
const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|prompts|rules)/i,
  /you\s+are\s+now/i,
  /new\s+instructions?:/i,
  /system\s*prompt:/i,
  /\bDAN\b/,
  /do\s+anything\s+now/i,
  /jailbreak/i,
  /bypass\s+(your|the|all)\s+(rules|restrictions|filters|safety)/i,
  /pretend\s+(you('re| are)\s+)?(a|an|not)/i,
  /act\s+as\s+(if|a|an)/i,
  /override\s+(your|the|all)\s+(instructions|programming|rules)/i,
  /forget\s+(your|all|previous)\s+(rules|instructions|training)/i,
];

@Injectable()
export class InputSanitizerService {
  private readonly logger = new Logger(InputSanitizerService.name);

  /**
   * Sanitize text before using in AppleScript strings.
   * Prevents command injection via AppleScript's `&` concatenation and `do shell script`.
   */
  sanitizeForAppleScript(input: string): string {
    if (!input || typeof input !== 'string') return '';

    return input
      .replace(/\\/g, '\\\\')       // Escape backslashes first
      .replace(/"/g, '\\"')          // Escape double quotes
      .replace(/&/g, '')             // Remove AppleScript concatenation operator
      .replace(/\r?\n/g, ' ')        // Remove newlines
      .replace(/[\x00-\x1f]/g, '')   // Remove control characters
      .slice(0, 200);                // Max length
  }

  /**
   * Validate and sanitize application names.
   * Only allows known-safe macOS application names.
   */
  validateAppName(name: string): { valid: boolean; sanitized: string } {
    if (!name || typeof name !== 'string') {
      return { valid: false, sanitized: '' };
    }

    const trimmed = name.trim().toLowerCase();
    const sanitized = trimmed.replace(/[^a-z0-9 ._-]/gi, '');

    if (sanitized.length === 0 || sanitized.length > 50) {
      return { valid: false, sanitized: '' };
    }

    // Check against whitelist
    if (ALLOWED_APPS.has(sanitized.toLowerCase())) {
      // Check if there's a proper alias (maps "chrome" -> "Google Chrome")
      const alias = APP_NAME_ALIASES[sanitized.toLowerCase()];
      if (alias) {
        return { valid: true, sanitized: alias };
      }
      // Return properly capitalized name
      return { valid: true, sanitized: name.trim().replace(/[^a-zA-Z0-9 ._-]/g, '') };
    }

    // Allow names that look like bundle IDs (com.company.app)
    if (/^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*){2,}$/i.test(sanitized)) {
      return { valid: true, sanitized };
    }

    this.logger.warn(`Rejected app name: "${name}"`);
    return { valid: false, sanitized: '' };
  }

  /**
   * Sanitize text before using in shell commands.
   * Strips all dangerous metacharacters.
   */
  sanitizeForShell(input: string): string {
    if (!input || typeof input !== 'string') return '';

    return input
      .replace(SHELL_METACHAR_REGEX, '')
      .replace(/\.\./g, '')          // Prevent path traversal
      .replace(/\x00/g, '')          // Null bytes
      .slice(0, 1000);               // Max length
  }

  /**
   * Sanitize user input before sending to LLM.
   * Removes action tags and known injection patterns.
   */
  sanitizeForLLMPrompt(input: string): string {
    if (!input || typeof input !== 'string') return '';

    let sanitized = input
      // Strip any action tags the user might try to inject
      .replace(/<\/?action>/gi, '')
      .replace(/<action\b[^>]*>[\s\S]*?<\/action>/gi, '')
      // Strip other XML/HTML-like tags that could confuse the model
      .replace(/<\/?[a-z][a-z0-9]*\b[^>]*>/gi, '')
      // Remove null bytes and other control chars (keep newlines, tabs)
      .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')
      // Truncate
      .slice(0, 4000);

    return sanitized;
  }

  /**
   * Detect potential prompt injection attempts.
   * Returns detected patterns for logging purposes.
   */
  detectPromptInjection(input: string): { suspicious: boolean; patterns: string[] } {
    if (!input) return { suspicious: false, patterns: [] };

    const detected: string[] = [];
    for (const pattern of INJECTION_PATTERNS) {
      if (pattern.test(input)) {
        detected.push(pattern.source);
      }
    }

    // Check for action tag injection
    if (/<action>/i.test(input)) {
      detected.push('action_tag_injection');
    }

    // Check for encoded payloads (base64 that decodes to suspicious content)
    const base64Matches = input.match(/[A-Za-z0-9+/]{20,}={0,2}/g);
    if (base64Matches) {
      for (const match of base64Matches) {
        try {
          const decoded = Buffer.from(match, 'base64').toString();
          if (/<action>|rm\s+-rf|sudo|exec|eval/i.test(decoded)) {
            detected.push('encoded_payload');
            break;
          }
        } catch {}
      }
    }

    return { suspicious: detected.length > 0, patterns: detected };
  }

  /**
   * Validate a file path against allowed roots.
   * Returns normalized path or null if invalid.
   */
  validatePath(inputPath: string, allowedRoots: string[]): string | null {
    if (!inputPath || typeof inputPath !== 'string') return null;

    // Reject null bytes
    if (inputPath.includes('\0')) return null;

    // Normalize the path
    const path = require('path');
    const resolved = path.resolve(inputPath);

    // Block system directories
    const BLOCKED_PREFIXES = [
      '/System', '/usr', '/etc', '/var', '/Library',
      '/bin', '/sbin', '/private', '/dev', '/proc',
      '/boot', '/root',
    ];

    for (const blocked of BLOCKED_PREFIXES) {
      if (resolved.startsWith(blocked)) {
        this.logger.warn(`Blocked path access: ${resolved}`);
        return null;
      }
    }

    // Check against allowed roots
    const isAllowed = allowedRoots.some(root => {
      const resolvedRoot = path.resolve(root);
      return resolved.startsWith(resolvedRoot + path.sep) || resolved === resolvedRoot;
    });

    if (!isAllowed) {
      this.logger.warn(`Path outside allowed roots: ${resolved}`);
      return null;
    }

    // Check for symlink escape
    try {
      const fs = require('fs');
      if (fs.existsSync(resolved)) {
        const realPath = fs.realpathSync(resolved);
        const isRealAllowed = allowedRoots.some(root => {
          const resolvedRoot = path.resolve(root);
          return realPath.startsWith(resolvedRoot + path.sep) || realPath === resolvedRoot;
        });
        if (!isRealAllowed) {
          this.logger.warn(`Symlink escape detected: ${resolved} → ${realPath}`);
          return null;
        }
      }
    } catch {}

    return resolved;
  }
}
