import { useRef, useCallback, useState } from 'react';

interface WakeWordOptions {
  wakeWord?: string;
  onWakeWordDetected: () => void;
  enabled?: boolean;
}

/**
 * Wake word detection via continuous audio energy monitoring.
 *
 * Web Speech API does NOT work in Electron (requires Google servers).
 * Instead: monitor mic levels → detect speech → record 2s clip → send to
 * voice-service for whisper.cpp transcription (tagged as 'wake-word' so the
 * server only checks for the wake word and NEVER forwards to agent brain).
 *
 * The server returns 'wake-word-detected' event which App.tsx picks up.
 */
export function useWakeWord({
  wakeWord = 'jarvis',
  onWakeWordDetected,
  enabled = true,
}: WakeWordOptions) {
  const [isListening, setIsListening] = useState(false);
  const activeRef = useRef(false);
  const callbackRef = useRef(onWakeWordDetected);
  const cooldownRef = useRef(false);
  const recordingRef = useRef(false);
  const cleanupRef = useRef<(() => void) | null>(null);
  /** Pause flag — set by external code to mute detection while TTS is playing */
  const pausedRef = useRef(false);
  callbackRef.current = onWakeWordDetected;

  const startListening = useCallback(async () => {
    if (activeRef.current || !enabled) return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
      });

      const ctx = new AudioContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.5;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);

      // Calibrate ambient noise (1.5s for more stable baseline)
      let ambientSum = 0, samples = 0;
      const calStart = Date.now();

      const calibrate = () => {
        if (Date.now() - calStart < 1500) {
          analyser.getByteFrequencyData(data);
          ambientSum += data.reduce((a, b) => a + b, 0) / data.length / 255;
          samples++;
          requestAnimationFrame(calibrate);
        } else {
          const ambient = samples > 0 ? ambientSum / samples : 0.03;
          // Require 3.5x ambient level — much less sensitive to background noise
          const threshold = Math.max(ambient * 3.5, 0.04);
          console.log(`[Wake] Calibrated: ambient=${ambient.toFixed(4)} threshold=${threshold.toFixed(4)}`);
          monitor(threshold);
        }
      };

      let frameId = 0;
      const monitor = (threshold: number) => {
        let speechFrames = 0;

        const check = () => {
          if (!activeRef.current) return;

          // Skip checks when paused (TTS speaking, processing, etc.)
          if (pausedRef.current || cooldownRef.current || recordingRef.current) {
            speechFrames = 0;
            frameId = requestAnimationFrame(check);
            return;
          }

          analyser.getByteFrequencyData(data);
          const level = data.reduce((a, b) => a + b, 0) / data.length / 255;

          if (level > threshold) {
            speechFrames++;
            // Require 10 consecutive frames (~170ms) of speech to trigger — avoids transient noise
            if (speechFrames > 10 && !recordingRef.current && !cooldownRef.current) {
              recordingRef.current = true;
              console.log(`[Wake] Speech detected (${level.toFixed(3)}), recording 2s clip...`);
              recordClip(stream, ctx).finally(() => {
                recordingRef.current = false;
                // 5s cooldown between wake word probes — prevents rapid re-triggering
                cooldownRef.current = true;
                setTimeout(() => { cooldownRef.current = false; }, 5000);
              });
            }
          } else {
            // Decay slowly to allow brief pauses
            speechFrames = Math.max(0, speechFrames - 1);
          }

          frameId = requestAnimationFrame(check);
        };
        check();
      };

      calibrate();
      activeRef.current = true;
      setIsListening(true);

      // Expose pause control via custom events
      const handlePause = () => { pausedRef.current = true; };
      const handleResume = () => {
        // Delay resume by 1s so TTS audio dies down
        setTimeout(() => { pausedRef.current = false; }, 1000);
      };
      window.addEventListener('jarvis-wake-pause', handlePause);
      window.addEventListener('jarvis-wake-resume', handleResume);

      cleanupRef.current = () => {
        cancelAnimationFrame(frameId);
        stream.getTracks().forEach(t => t.stop());
        ctx.close().catch(() => {});
        window.removeEventListener('jarvis-wake-pause', handlePause);
        window.removeEventListener('jarvis-wake-resume', handleResume);
      };
    } catch (err) {
      console.error('[Wake] Mic error:', err);
    }
  }, [enabled, wakeWord]);

  const stopListening = useCallback(() => {
    activeRef.current = false;
    cleanupRef.current?.();
    cleanupRef.current = null;
    recordingRef.current = false;
    setIsListening(false);
  }, []);

  return { isListening, startListening, stopListening };
}

/**
 * Downsample Float32Array from inputRate to outputRate (linear interpolation).
 */
function downsample(input: Float32Array, inputRate: number, outputRate: number): Float32Array {
  if (inputRate <= outputRate) return input;
  const ratio = inputRate / outputRate;
  const outputLen = Math.floor(input.length / ratio);
  const output = new Float32Array(outputLen);
  for (let i = 0; i < outputLen; i++) {
    const srcIdx = i * ratio;
    const idx = Math.floor(srcIdx);
    const frac = srcIdx - idx;
    output[i] = idx + 1 < input.length
      ? input[idx] * (1 - frac) + input[idx + 1] * frac
      : input[idx];
  }
  return output;
}

/**
 * Record a 2s audio clip and send it to the server tagged as 'wake-word'.
 * The server will ONLY check for wake word — it will NOT forward to agent brain.
 */
async function recordClip(stream: MediaStream, ctx: AudioContext): Promise<void> {
  const TARGET_RATE = 16000;
  return new Promise(resolve => {
    try {
      const src = ctx.createMediaStreamSource(stream);
      const proc = ctx.createScriptProcessor(4096, 1, 1);
      const chunks: Float32Array[] = [];
      proc.onaudioprocess = e => chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
      src.connect(proc);
      proc.connect(ctx.destination);

      setTimeout(async () => {
        try { proc.disconnect(); src.disconnect(); } catch {}
        const totalLen = chunks.reduce((s, c) => s + c.length, 0);
        if (totalLen > 0) {
          const merged = new Float32Array(totalLen);
          let off = 0;
          for (const c of chunks) { merged.set(c, off); off += c.length; }

          const resampled = downsample(merged, ctx.sampleRate, TARGET_RATE);

          const pcm = new Int16Array(resampled.length);
          for (let i = 0; i < resampled.length; i++) {
            const v = Math.max(-1, Math.min(1, resampled[i]));
            pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
          }
          try {
            // TAG AS WAKE-WORD so server doesn't forward to agent brain
            await window.jarvis.sendAudio(pcm.buffer, 'wake-word');
          } catch {}
        }
        resolve();
      }, 2000);
    } catch {
      resolve();
    }
  });
}
