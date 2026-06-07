import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

@Injectable()
export class TtsService implements OnModuleInit {
  private readonly logger = new Logger(TtsService.name);
  private piperPath: string | null = null;
  private modelPath: string | null = null;

  constructor(private readonly config: ConfigService) {}

  onModuleInit() {
    this.detectPiper();
  }

  private detectPiper() {
    // Try env var first (set by setup-voice.sh), then common paths
    const candidates = [
      this.config.get<string>('PIPER_PATH', ''),
      this.config.get<string>('PIPER_BIN_PATH', ''),
      '/usr/local/bin/piper',
      '/opt/homebrew/bin/piper',
      path.join(os.homedir(), '.easy-developer', 'voice', 'piper', 'piper', 'piper'),
      path.join(os.homedir(), '.easy-developer', 'voice', 'piper', 'piper'),
    ].filter(Boolean);

    for (const bin of candidates) {
      try {
        const stat = fs.statSync(bin);
        if (stat.isFile()) {
          // Verify architecture matches (skip x86_64 binary on arm64)
          try {
            const fileInfo = execSync(`file "${bin}"`, { encoding: 'utf-8' });
            const arch = os.arch();
            if (arch === 'arm64' && fileInfo.includes('x86_64') && !fileInfo.includes('arm64')) {
              this.logger.warn(`Piper at ${bin} is x86_64 only — skipping. TTS will use browser Speech Synthesis.`);
              continue;
            }
          } catch {}
          this.piperPath = bin;
          this.logger.log(`Found Piper TTS at ${bin}`);
          break;
        }
      } catch {}
    }

    // Try env var first, then common model paths
    const modelCandidates = [
      this.config.get<string>('PIPER_VOICE_PATH', ''),
      this.config.get<string>('PIPER_MODEL_PATH', ''),
      path.join(os.homedir(), '.easy-developer', 'voice', 'models', 'en_US-lessac-medium.onnx'),
      path.join(os.homedir(), '.cache', 'piper', 'en_US-amy-medium.onnx'),
      path.join(os.homedir(), 'piper-models', 'en_US-amy-medium.onnx'),
    ].filter(Boolean);

    for (const model of modelCandidates) {
      try {
        if (fs.existsSync(model)) {
          this.modelPath = model;
          this.logger.log(`Found Piper model at ${model}`);
          break;
        }
      } catch {}
    }

    if (!this.piperPath) {
      this.logger.warn(
        'Piper TTS not found. TTS will rely on browser Speech Synthesis API. ' +
        'Install with: brew install piper',
      );
    }
  }

  isAvailable(): boolean {
    return !!this.piperPath && !!this.modelPath;
  }

  isPiperAvailable(): boolean {
    return !!this.piperPath;
  }

  getEngine(): string {
    if (this.piperPath && this.modelPath) return 'piper';
    return 'web-speech-synthesis';
  }

  getAvailableVoices(): { id: string; name: string; engine: string }[] {
    const voices = [
      { id: 'web-default', name: 'Browser Default', engine: 'web-speech-synthesis' },
    ];

    if (this.piperPath && this.modelPath) {
      voices.unshift({
        id: 'piper-amy',
        name: 'Amy (Piper)',
        engine: 'piper',
      });
    }

    return voices;
  }

  async synthesize(text: string, voice?: string): Promise<Buffer> {
    this.logger.log(`Synthesizing text (${text.length} chars) with voice: ${voice || 'default'}`);

    if (!this.piperPath || !this.modelPath) {
      // Return empty buffer — frontend will use Web Speech Synthesis API
      return Buffer.alloc(0);
    }

    const tmpFile = path.join(os.tmpdir(), `voice-tts-${Date.now()}.wav`);
    try {
      execSync(
        `echo "${text.replace(/"/g, '\\"')}" | "${this.piperPath}" --model "${this.modelPath}" --output_file "${tmpFile}"`,
        { timeout: 30000 },
      );

      const audioBuffer = fs.readFileSync(tmpFile);
      return audioBuffer;
    } catch (err) {
      this.logger.error('Piper TTS failed:', err);
      return Buffer.alloc(0);
    } finally {
      try { fs.unlinkSync(tmpFile); } catch {}
    }
  }
}
