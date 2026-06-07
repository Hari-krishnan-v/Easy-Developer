import { Injectable, Logger } from '@nestjs/common';
import { AppleScriptTemplates } from './applescript-templates';
import { classifyCommand, isCommandBlocked, SAFE_COMMANDS, DANGEROUS_COMMANDS } from './command-whitelist';
import { CommandCategory } from '@easy-developer/shared-types';
import { InputSanitizerService } from '../security/input-sanitizer.service';
import { CommandSandboxService } from '../security/command-sandbox.service';

export interface CommandExecution {
  success: boolean;
  output?: string;
  error?: string;
  requiresApproval: boolean;
  commandId?: string;
  blocked?: boolean;
}

@Injectable()
export class SystemControlService {
  private readonly logger = new Logger(SystemControlService.name);

  constructor(
    private readonly sanitizer: InputSanitizerService,
    private readonly sandbox: CommandSandboxService,
  ) {}

  async executeAppleScript(script: string): Promise<{ success: boolean; output?: string; error?: string; blocked?: boolean }> {
    const result = await this.sandbox.executeAppleScript(script);
    if (result.blocked) {
      this.logger.warn(`AppleScript blocked: ${result.reason}`);
    }
    return result;
  }

  async openApp(appName: string): Promise<CommandExecution> {
    const validation = this.sanitizer.validateAppName(appName);
    if (!validation.valid) {
      return { success: false, error: `Application "${appName}" is not in the allowed list`, requiresApproval: false, blocked: true };
    }
    const script = AppleScriptTemplates.openApp(validation.sanitized);
    const result = await this.executeAppleScript(script);
    return { ...result, requiresApproval: false };
  }

  async quitApp(appName: string): Promise<CommandExecution> {
    const validation = this.sanitizer.validateAppName(appName);
    if (!validation.valid) {
      return { success: false, error: `Application "${appName}" is not in the allowed list`, requiresApproval: false, blocked: true };
    }
    const script = AppleScriptTemplates.quitApp(validation.sanitized);
    const result = await this.executeAppleScript(script);
    return { ...result, requiresApproval: false };
  }

  async controlMusic(action: 'play' | 'pause' | 'next' | 'previous' | 'current', player: 'spotify' | 'music' = 'spotify'): Promise<CommandExecution> {
    let script: string;
    if (player === 'spotify') {
      switch (action) {
        case 'play': script = AppleScriptTemplates.spotifyPlay(); break;
        case 'pause': script = AppleScriptTemplates.spotifyPause(); break;
        case 'next': script = AppleScriptTemplates.spotifyNext(); break;
        case 'previous': script = AppleScriptTemplates.spotifyPrevious(); break;
        case 'current': script = AppleScriptTemplates.spotifyCurrentTrack(); break;
      }
    } else {
      switch (action) {
        case 'play': script = AppleScriptTemplates.musicPlay(); break;
        case 'pause': script = AppleScriptTemplates.musicPause(); break;
        case 'next': script = AppleScriptTemplates.musicNext(); break;
        case 'previous': script = AppleScriptTemplates.musicPrevious(); break;
        case 'current': script = 'tell application "Music" to get name of current track'; break;
      }
    }
    const result = await this.executeAppleScript(script);
    return { ...result, requiresApproval: false };
  }

  async setVolume(level: number): Promise<CommandExecution> {
    const clamped = Math.max(0, Math.min(100, level));
    const script = AppleScriptTemplates.setVolume(clamped);
    const result = await this.executeAppleScript(script);
    return { ...result, requiresApproval: false };
  }

  async muteToggle(mute: boolean): Promise<CommandExecution> {
    const script = mute ? AppleScriptTemplates.muteVolume() : AppleScriptTemplates.unmuteVolume();
    const result = await this.executeAppleScript(script);
    return { ...result, requiresApproval: false };
  }

  async sendNotification(title: string, message: string): Promise<CommandExecution> {
    const script = AppleScriptTemplates.sendNotification(title, message);
    const result = await this.executeAppleScript(script);
    return { ...result, requiresApproval: false };
  }

  async openURL(url: string, browser?: string): Promise<CommandExecution> {
    // Validate URL format
    if (!/^https?:\/\//i.test(url)) {
      url = `https://${url}`;
    }
    if (browser) {
      const validation = this.sanitizer.validateAppName(browser);
      if (!validation.valid) {
        return { success: false, error: `Browser "${browser}" is not in the allowed list`, requiresApproval: false, blocked: true };
      }
      const script = AppleScriptTemplates.openURL(url, validation.sanitized);
      const result = await this.executeAppleScript(script);
      return { ...result, requiresApproval: false };
    }
    const script = AppleScriptTemplates.openURLDefault(url);
    const result = await this.executeAppleScript(script);
    return { ...result, requiresApproval: false };
  }

  async openFolder(path: string): Promise<CommandExecution> {
    const validatedPath = this.sanitizer.validatePath(path, [process.env.HOME || '/Users']);
    if (!validatedPath) {
      return { success: false, error: `Path "${path}" is not allowed`, requiresApproval: false, blocked: true };
    }
    const script = AppleScriptTemplates.openFolder(validatedPath);
    const result = await this.executeAppleScript(script);
    return { ...result, requiresApproval: false };
  }

  async runTerminalCommand(command: string): Promise<CommandExecution> {
    // Check blocklist first
    const blockCheck = this.sandbox.isBlocked(command);
    if (blockCheck.blocked) {
      this.logger.warn(`BLOCKED terminal command: "${command}"`);
      return {
        success: false,
        error: 'This command has been blocked for security reasons.',
        requiresApproval: false,
        blocked: true,
      };
    }

    const result = await this.sandbox.execute(command);
    if (result.blocked) {
      return { success: false, error: result.error, requiresApproval: false, blocked: true };
    }
    return {
      success: result.success,
      output: result.output?.trim(),
      error: result.error,
      requiresApproval: false,
    };
  }

  isCommandSafe(input: string): boolean {
    const classified = classifyCommand(input);
    return classified !== null && !classified.requiresApproval;
  }

  classifyCommand(input: string) {
    return classifyCommand(input);
  }
}
