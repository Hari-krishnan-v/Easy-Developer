import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { execFile, execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

interface TranscriptionResult {
  text: string;
  language: string;
  confidence: number;
  duration: number;
}

@Injectable()
export class SttService implements OnModuleInit {
  private readonly logger = new Logger(SttService.name);
  private whisperPath: string | null = null;
  private modelPath: string | null = null;

  constructor(private readonly config: ConfigService) {}

  onModuleInit() {
    this.detectWhisper();
  }

  private detectWhisper() {
    const candidates = [
      this.config.get<string>('WHISPER_CPP_PATH', ''),
      this.config.get<string>('WHISPER_BIN_PATH', ''),
      '/opt/homebrew/bin/whisper-cli',
      '/opt/homebrew/bin/whisper-cpp',
      '/opt/homebrew/bin/whisper',
      '/usr/local/bin/whisper-cli',
      '/usr/local/bin/whisper-cpp',
      '/usr/local/bin/whisper',
      path.join(os.homedir(), '.easy-developer', 'voice', 'whisper', 'whisper.cpp', 'main'),
    ].filter(Boolean);

    for (const bin of candidates) {
      try {
        if (fs.existsSync(bin)) {
          this.whisperPath = bin;
          this.logger.log(`Found whisper.cpp at ${bin}`);
          break;
        }
      } catch {}
    }

    const modelCandidates = [
      this.config.get<string>('WHISPER_MODEL_PATH', ''),
      path.join(os.homedir(), '.easy-developer', 'voice', 'models', 'ggml-base.en.bin'),
      path.join(os.homedir(), '.cache', 'whisper', 'ggml-small.bin'),
      path.join(os.homedir(), '.cache', 'whisper', 'ggml-base.bin'),
      path.join(os.homedir(), 'whisper-models', 'ggml-small.bin'),
    ].filter(Boolean);

    for (const model of modelCandidates) {
      try {
        if (fs.existsSync(model)) {
          this.modelPath = model;
          this.logger.log(`Found whisper model at ${model}`);
          break;
        }
      } catch {}
    }

    if (!this.whisperPath) {
      this.logger.warn(
        'whisper.cpp not found. STT will rely on browser Web Speech API. ' +
        'Install with: brew install whisper-cpp',
      );
    }
  }

  isAvailable(): boolean {
    return !!this.whisperPath && !!this.modelPath;
  }

  isWhisperAvailable(): boolean {
    return !!this.whisperPath;
  }

  getEngine(): string {
    if (this.whisperPath && this.modelPath) return 'whisper.cpp';
    return 'web-speech-api';
  }

  /**
   * Add a WAV header to raw PCM data so whisper.cpp can read it.
   */
  private addWavHeader(pcmData: Buffer, sampleRate: number, channels: number, bitsPerSample: number): Buffer {
    const byteRate = sampleRate * channels * (bitsPerSample / 8);
    const blockAlign = channels * (bitsPerSample / 8);
    const dataSize = pcmData.length;
    const headerSize = 44;

    const header = Buffer.alloc(headerSize);
    header.write('RIFF', 0);
    header.writeUInt32LE(dataSize + headerSize - 8, 4);
    header.write('WAVE', 8);
    header.write('fmt ', 12);
    header.writeUInt32LE(16, 16);
    header.writeUInt16LE(1, 20);
    header.writeUInt16LE(channels, 22);
    header.writeUInt32LE(sampleRate, 24);
    header.writeUInt32LE(byteRate, 28);
    header.writeUInt16LE(blockAlign, 32);
    header.writeUInt16LE(bitsPerSample, 34);
    header.write('data', 36);
    header.writeUInt32LE(dataSize, 40);

    return Buffer.concat([header, pcmData]);
  }

  /**
   * Detect if the audio buffer is mostly silence (below energy threshold).
   * Returns true if audio has enough energy to be worth transcribing.
   */
  private hasVoiceActivity(pcmBuffer: Buffer): boolean {
    if (pcmBuffer.length < 3200) return false; // Less than 0.1s at 16kHz 16-bit

    const samples = new Int16Array(pcmBuffer.buffer, pcmBuffer.byteOffset, pcmBuffer.length / 2);
    const totalSamples = samples.length;

    // Calculate RMS energy
    let sumSq = 0;
    for (let i = 0; i < totalSamples; i++) {
      sumSq += samples[i] * samples[i];
    }
    const rms = Math.sqrt(sumSq / totalSamples);

    // Also check peak amplitude
    let maxAbs = 0;
    for (let i = 0; i < totalSamples; i++) {
      const abs = Math.abs(samples[i]);
      if (abs > maxAbs) maxAbs = abs;
    }

    const rmsThreshold = 200;  // ~0.6% of max amplitude
    const peakThreshold = 1000; // ~3% of max amplitude

    const hasVoice = rms > rmsThreshold || maxAbs > peakThreshold;
    this.logger.log(`VAD: rms=${rms.toFixed(0)} peak=${maxAbs} → ${hasVoice ? 'VOICE' : 'SILENCE'}`);
    return hasVoice;
  }

  /**
   * Trim leading and trailing silence from PCM audio.
   * Keeps a small padding around detected speech.
   */
  private trimSilence(pcmBuffer: Buffer): Buffer {
    const samples = new Int16Array(pcmBuffer.buffer, pcmBuffer.byteOffset, pcmBuffer.length / 2);
    const totalSamples = samples.length;
    if (totalSamples < 1600) return pcmBuffer; // Too short to trim

    const silenceThreshold = 300;
    const paddingSamples = 1600; // 0.1s padding at 16kHz
    const windowSize = 160; // 10ms window

    // Find first voice sample
    let start = 0;
    for (let i = 0; i < totalSamples - windowSize; i += windowSize) {
      let windowMax = 0;
      for (let j = i; j < i + windowSize && j < totalSamples; j++) {
        const abs = Math.abs(samples[j]);
        if (abs > windowMax) windowMax = abs;
      }
      if (windowMax > silenceThreshold) {
        start = Math.max(0, i - paddingSamples);
        break;
      }
    }

    // Find last voice sample
    let end = totalSamples;
    for (let i = totalSamples - windowSize; i >= 0; i -= windowSize) {
      let windowMax = 0;
      for (let j = i; j < i + windowSize && j < totalSamples; j++) {
        const abs = Math.abs(samples[j]);
        if (abs > windowMax) windowMax = abs;
      }
      if (windowMax > silenceThreshold) {
        end = Math.min(totalSamples, i + windowSize + paddingSamples);
        break;
      }
    }

    if (start >= end) return pcmBuffer; // No voice found, return as-is

    const trimmedSamples = samples.slice(start, end);
    const trimmedBuffer = Buffer.from(trimmedSamples.buffer, trimmedSamples.byteOffset, trimmedSamples.byteLength);

    this.logger.log(`Trimmed: ${totalSamples} → ${trimmedSamples.length} samples (${(trimmedSamples.length / 16000).toFixed(2)}s)`);
    return trimmedBuffer;
  }

  /**
   * Clean up whisper output text by removing artifacts.
   */
  private cleanTranscription(raw: string): string {
    return raw
      // Remove bracketed annotations like [BLANK_AUDIO], (eerie music), [Music], etc.
      .replace(/\[(?:BLANK_AUDIO|MUSIC|SILENCE|APPLAUSE|LAUGHTER|NOISE|INAUDIBLE)\]/gi, '')
      .replace(/\((?:eerie |dramatic |soft |loud )?(?:music|silence|noise|applause|laughter|inaudible|blank audio)[^)]*\)/gi, '')
      // Remove repeated tokens like "the the the" or "um um um"
      .replace(/\b(\w+)\s+(?:\1\s+){2,}/gi, '$1 ')
      // Remove leading/trailing dots and dashes
      .replace(/^[\s.\-–—]+|[\s.\-–—]+$/g, '')
      // Remove whisper hallucination patterns: long repeated phrases, "Thank you for watching", etc.
      .replace(/thank you for watching\.?/gi, '')
      .replace(/thanks for watching\.?/gi, '')
      .replace(/please subscribe\.?/gi, '')
      .replace(/like and subscribe\.?/gi, '')
      // Collapse multiple spaces
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Transcribe audio buffer using whisper.cpp (async, non-blocking).
   */
  async transcribe(audioBuffer: Buffer): Promise<TranscriptionResult> {
    const startTime = Date.now();
    this.logger.log(`Transcribing audio buffer (${audioBuffer.length} bytes, ~${(audioBuffer.length / 32000).toFixed(1)}s)`);

    if (!this.whisperPath || !this.modelPath) {
      return { text: '', language: 'en', confidence: 0, duration: 0 };
    }

    // Voice activity detection — skip if just silence/noise
    if (!this.hasVoiceActivity(audioBuffer)) {
      this.logger.log('Skipping transcription — no voice activity detected');
      return { text: '', language: 'en', confidence: 0, duration: 0 };
    }

    // Trim silence for faster processing
    const trimmedPcm = this.trimSilence(audioBuffer);

    // Write buffer to temp WAV file with proper header
    const tmpFile = path.join(os.tmpdir(), `voice-stt-${Date.now()}.wav`);
    try {
      const wavBuffer = this.addWavHeader(trimmedPcm, 16000, 1, 16);
      fs.writeFileSync(tmpFile, wavBuffer);

      const isWhisperCli = this.whisperPath!.includes('whisper-cli');

      // Use async execFile instead of blocking execSync
      const args = isWhisperCli
        ? ['-m', this.modelPath!, '-f', tmpFile, '--no-timestamps', '-l', 'en', '-t', '4']
        : ['-m', this.modelPath!, '-f', tmpFile, '--output-txt', '--no-timestamps', '-l', 'en', '-t', '4'];

      const result = await new Promise<string>((resolve, reject) => {
        execFile(this.whisperPath!, args, { timeout: 30000 }, (error, stdout, stderr) => {
          if (error && !stdout) {
            reject(error);
            return;
          }
          // whisper-cli writes transcription to stdout, logs/timings to stderr
          resolve(stdout);
        });
      });

      const cleanedText = this.cleanTranscription(result);
      const elapsed = Date.now() - startTime;
      const audioDuration = trimmedPcm.length / (16000 * 2);

      // Calculate confidence: high for fast transcription, lower for long/slow
      const rtf = elapsed / (audioDuration * 1000); // Real-time factor
      const confidence = cleanedText.length > 0 ? Math.max(0.5, Math.min(0.99, 1.0 - rtf * 0.3)) : 0;

      this.logger.log(`Transcribed in ${elapsed}ms (RTF=${rtf.toFixed(2)}): "${cleanedText}"`);

      return {
        text: cleanedText,
        language: 'en',
        confidence,
        duration: audioDuration,
      };
    } catch (err) {
      this.logger.error('Whisper transcription failed:', err);
      return { text: '', language: 'en', confidence: 0, duration: 0 };
    } finally {
      try { fs.unlinkSync(tmpFile); } catch {}
    }
  }
}
