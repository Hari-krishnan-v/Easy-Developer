'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { getVoiceServiceURL } from '@/lib/api-client';

const VOICE_SERVICE_URL = getVoiceServiceURL();

interface VoiceMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: Date;
}

interface VoiceStatus {
  stt: { available: boolean; engine: string };
  tts: { available: boolean; engine: string };
}

export function useVoice() {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [messages, setMessages] = useState<VoiceMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [serviceStatus, setServiceStatus] = useState<VoiceStatus | null>(null);
  const [volume, setVolume] = useState(0);

  const recognitionRef = useRef<any>(null);
  const synthRef = useRef<SpeechSynthesisUtterance | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const animFrameRef = useRef<number>(0);

  // Check service status
  useEffect(() => {
    fetch(`${VOICE_SERVICE_URL}/api/voice/status`)
      .then((r) => r.json())
      .then(setServiceStatus)
      .catch(() => setServiceStatus(null));
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopListening();
      stopSpeaking();
    };
  }, []);

  const startVolumeMonitoring = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const audioCtx = new AudioContext();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyserRef.current = analyser;

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(dataArray);
        const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
        setVolume(Math.min(avg / 128, 1));
        animFrameRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // Mic access denied — volume will stay at 0
    }
  }, []);

  const stopVolumeMonitoring = useCallback(() => {
    cancelAnimationFrame(animFrameRef.current);
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    analyserRef.current = null;
    setVolume(0);
  }, []);

  const recordingChunksRef = useRef<Float32Array[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const recorderProcRef = useRef<ScriptProcessorNode | null>(null);
  const recorderSrcRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const silenceCountRef = useRef(0);
  const speechFoundRef = useRef(false);
  const recTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finishingRef = useRef(false); // lock to prevent double-finish
  const cooldownRef = useRef(false); // cooldown after recording ends

  /**
   * Downsample Float32Array from inputRate → outputRate using linear interpolation.
   */
  const downsampleLinear = (input: Float32Array, inputRate: number, outputRate: number): Float32Array => {
    if (inputRate <= outputRate) return input;
    const ratio = inputRate / outputRate;
    const outLen = Math.floor(input.length / ratio);
    const output = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const srcIdx = i * ratio;
      const idx = Math.floor(srcIdx);
      const frac = srcIdx - idx;
      output[i] = idx + 1 < input.length
        ? input[idx] * (1 - frac) + input[idx + 1] * frac
        : input[idx];
    }
    return output;
  };

  /**
   * Finish recording, process audio, send to whisper via API, and forward as message.
   */
  const finishWhisperRecording = useCallback(async () => {
    // Prevent double-firing (silence detector + hard limit + manual stop can race)
    if (finishingRef.current) return;
    finishingRef.current = true;

    const stream = mediaStreamRef.current;
    const ctx = audioCtxRef.current;
    const proc = recorderProcRef.current;
    const src = recorderSrcRef.current;
    const chunks = recordingChunksRef.current;

    if (!stream && !ctx) { finishingRef.current = false; return; }

    if (recTimerRef.current) { clearTimeout(recTimerRef.current); recTimerRef.current = null; }
    cancelAnimationFrame(animFrameRef.current);

    if (stream) stream.getTracks().forEach(t => t.stop());
    try { proc?.disconnect(); src?.disconnect(); } catch {}
    mediaStreamRef.current = null;
    audioCtxRef.current = null;
    recorderProcRef.current = null;
    recorderSrcRef.current = null;
    analyserRef.current = null;

    const len = chunks.reduce((s, c) => s + c.length, 0);
    if (len > 0 && ctx) {
      const merged = new Float32Array(len);
      let off = 0;
      for (const c of chunks) { merged.set(c, off); off += c.length; }

      const TARGET = 16000;
      let samples = ctx.sampleRate > TARGET
        ? downsampleLinear(merged, ctx.sampleRate, TARGET)
        : merged;

      // Normalize
      let peak = 0;
      for (let i = 0; i < samples.length; i++) {
        const abs = Math.abs(samples[i]);
        if (abs > peak) peak = abs;
      }
      if (peak > 0 && peak < 0.5) {
        const gain = Math.min(0.95 / peak, 4.0);
        for (let i = 0; i < samples.length; i++) samples[i] *= gain;
      }

      // Convert to Int16 PCM → base64
      const pcm = new Int16Array(samples.length);
      for (let i = 0; i < samples.length; i++) {
        const v = Math.max(-1, Math.min(1, samples[i]));
        pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
      }

      // Send to whisper via REST API
      setIsProcessing(true);
      try {
        const bytes = new Uint8Array(pcm.buffer);
        let binary = '';
        for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
        const b64 = btoa(binary);

        const res = await fetch(`${VOICE_SERVICE_URL}/api/voice/transcribe`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ audio: b64 }),
        });
        const data = await res.json();
        const text = data.text?.trim();
        if (text) {
          setTranscript(text);
          // Auto-send to chat
          sendMessage(text);
        } else {
          setError('No speech detected. Try speaking louder or closer to the microphone.');
        }
      } catch {
        setError('Failed to transcribe audio. Is the voice service running?');
      } finally {
        setIsProcessing(false);
      }
    }

    ctx?.close().catch(() => {});
    recordingChunksRef.current = [];
    setIsListening(false);
    setVolume(0);

    // Cooldown: prevent immediate re-recording (e.g. from stale events)
    cooldownRef.current = true;
    setTimeout(() => { cooldownRef.current = false; finishingRef.current = false; }, 1500);
  }, []);

  const startListening = useCallback(() => {
    setError(null);

    // Block if still in cooldown from previous recording
    if (cooldownRef.current) return;

    // First try: whisper.cpp via local recording + API (works offline, any browser)
    if (serviceStatus?.stt?.available) {
      (async () => {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: { sampleRate: 16000, channelCount: 1, echoCancellation: true, noiseSuppression: true },
          });
          mediaStreamRef.current = stream;

          const ctx = new AudioContext({ sampleRate: 16000 });
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          recorderSrcRef.current = src;

          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          src.connect(analyser);
          analyserRef.current = analyser;

          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          const tick = () => {
            if (!analyserRef.current) return;
            analyserRef.current.getByteFrequencyData(dataArray);
            const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length / 255;
            setVolume(avg);
            animFrameRef.current = requestAnimationFrame(tick);
          };
          tick();

          const chunks: Float32Array[] = [];
          recordingChunksRef.current = chunks;
          silenceCountRef.current = 0;
          speechFoundRef.current = false;

          const proc = ctx.createScriptProcessor(4096, 1, 1);
          recorderProcRef.current = proc;
          proc.onaudioprocess = e => {
            const ch = e.inputBuffer.getChannelData(0);
            chunks.push(new Float32Array(ch));

            // RMS energy over the chunk (more robust than peak for speech detection)
            let sumSq = 0;
            for (let i = 0; i < ch.length; i++) sumSq += ch[i] * ch[i];
            const rms = Math.sqrt(sumSq / ch.length);

            // Speech threshold: 0.015 RMS filters out background noise
            // but catches normal speech (typical speech RMS is 0.05-0.3)
            if (rms > 0.015) {
              speechFoundRef.current = true;
              silenceCountRef.current = 0;
            } else if (speechFoundRef.current) {
              silenceCountRef.current++;
              // At 16kHz with 4096 buffer: each frame ~256ms
              // 12 frames ≈ 3s of silence — enough for natural pauses between sentences
              if (silenceCountRef.current >= 12) {
                finishWhisperRecording();
              }
            }
          };
          src.connect(proc);
          proc.connect(ctx.destination);

          setIsListening(true);
          // NOTE: Do NOT call startVolumeMonitoring() — the analyser above already drives volume

          // Hard limit: 30s max recording
          recTimerRef.current = setTimeout(() => finishWhisperRecording(), 30000);
        } catch {
          setError('Microphone access denied.');
        }
      })();
      return;
    }

    // Fallback: Web Speech API (Chrome/Edge only, requires internet)
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setError('Speech recognition not available. Start the voice service for whisper.cpp, or use Chrome/Edge for Web Speech API.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setIsListening(true);
      startVolumeMonitoring();
    };

    recognition.onresult = (event: any) => {
      let interim = '';
      let final = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          final += result[0].transcript;
        } else {
          interim += result[0].transcript;
        }
      }
      if (final) {
        setTranscript((prev) => (prev + ' ' + final).trim());
      }
      setInterimTranscript(interim);
    };

    recognition.onerror = (event: any) => {
      if (event.error === 'network') {
        setError(
          'Web Speech API requires internet. Start the voice service for offline STT via whisper.cpp.',
        );
        recognition.stop();
      } else if (event.error === 'not-allowed') {
        setError('Microphone access denied. Please allow microphone permission in your browser settings.');
        recognition.stop();
      } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
        setError(`Speech recognition error: ${event.error}`);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      stopVolumeMonitoring();
    };

    recognitionRef.current = recognition;
    recognition.start();
  }, [startVolumeMonitoring, stopVolumeMonitoring, serviceStatus, finishWhisperRecording]);

  const stopListening = useCallback(() => {
    // If using whisper recording mode, finish and send
    if (audioCtxRef.current || recorderProcRef.current) {
      finishWhisperRecording();
      return;
    }
    // Otherwise stop Web Speech API
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setIsListening(false);
    stopVolumeMonitoring();
  }, [stopVolumeMonitoring, finishWhisperRecording]);

  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim()) return;

      const userMsg: VoiceMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        text: text.trim(),
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setTranscript('');
      setInterimTranscript('');
      setIsProcessing(true);
      setError(null);

      try {
        const userId = typeof window !== 'undefined' ? localStorage.getItem('userId') : null;
        const res = await fetch(`${VOICE_SERVICE_URL}/api/voice/chat`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(userId ? { 'x-user-id': userId } : {}),
          },
          body: JSON.stringify({ text: text.trim() }),
        });

        const data = await res.json();
        const reply = data.reply || data.data?.reply || 'No response received.';

        const aiMsg: VoiceMessage = {
          id: `ai-${Date.now()}`,
          role: 'assistant',
          text: reply,
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, aiMsg]);

        // Speak the reply using Web Speech Synthesis
        speak(reply);
      } catch (err) {
        setError('Failed to get AI response. Is the voice service running?');
      } finally {
        setIsProcessing(false);
      }
    },
    [],
  );

  const speak = useCallback((text: string) => {
    if (!window.speechSynthesis) {
      setError('Speech synthesis not supported in this browser.');
      return;
    }

    // Cancel any ongoing speech
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    // Try to use a good English voice
    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find(
      (v) =>
        v.name.includes('Samantha') ||
        v.name.includes('Karen') ||
        v.name.includes('Daniel') ||
        v.name.includes('Google') ||
        (v.lang.startsWith('en') && v.localService),
    );
    if (preferred) utterance.voice = preferred;

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    synthRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  }, []);

  const stopSpeaking = useCallback(() => {
    window.speechSynthesis?.cancel();
    setIsSpeaking(false);
  }, []);

  const clearMessages = useCallback(() => {
    setMessages([]);
    setTranscript('');
    setInterimTranscript('');
    setError(null);
  }, []);

  return {
    isListening,
    isSpeaking,
    isProcessing,
    transcript,
    interimTranscript,
    messages,
    error,
    volume,
    serviceStatus,
    startListening,
    stopListening,
    sendMessage,
    speak,
    stopSpeaking,
    clearMessages,
    setTranscript,
  };
}
