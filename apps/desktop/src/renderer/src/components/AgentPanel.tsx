import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { Mic, MicOff, X, Check, PhoneOff, Shield, Minus, Send } from 'lucide-react';
import { useAgentStore } from '@/stores/agent-store';
import { useAgent } from '@/hooks/use-agent';

/* ─── constants ─── */
const ORB_SIZE = 150;
const ORB_RADIUS = ORB_SIZE / 2;
const BAR_COUNT = 56;

const STATUS_MAP: Record<string, { color: string; glow: string; label: string }> = {
  idle:      { color: '#638cff', glow: 'rgba(99,140,255,0.35)',  label: 'Ready' },
  listening: { color: '#00d4ff', glow: 'rgba(0,212,255,0.4)',    label: 'Listening' },
  thinking:  { color: '#a78bfa', glow: 'rgba(167,139,250,0.4)',  label: 'Processing' },
  speaking:  { color: '#22d3ee', glow: 'rgba(34,211,238,0.35)',  label: 'Speaking' },
  executing: { color: '#f0b429', glow: 'rgba(240,180,41,0.35)',  label: 'Running' },
};

interface Toast {
  id: string;
  text: string;
  type: 'success' | 'error' | 'info';
  exiting?: boolean;
}

/* ─── particles (static) ─── */
const PARTICLES = Array.from({ length: 18 }, (_, i) => ({
  left: `${8 + Math.random() * 84}%`,
  top: `${8 + Math.random() * 84}%`,
  size: 1 + Math.random() * 1.5,
  dx: `${(Math.random() - 0.5) * 60}px`,
  dy: `${(Math.random() - 0.5) * 60}px`,
  duration: 10 + Math.random() * 20,
  delay: Math.random() * 10,
}));

export function AgentPanel() {
  const store = useAgentStore();
  const agent = useAgent();

  /* ─── input state ─── */
  const [input, setInput] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  /* ─── recording state ─── */
  const [isRecording, setIsRecording] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);

  /* ─── toast state ─── */
  const [toasts, setToasts] = useState<Toast[]>([]);
  const prevMsgCountRef = useRef(store.messages.length);

  /* ─── refs for recording ─── */
  const mediaRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const levelFrameRef = useRef(0);
  const recordChunksRef = useRef<Float32Array[]>([]);
  const recordStreamRef = useRef<MediaStream | null>(null);
  const recordProcRef = useRef<ScriptProcessorNode | null>(null);
  const recordSrcRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const silenceFramesRef = useRef(0);
  const speechDetectedRef = useRef(false);
  const autoStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finishingRef = useRef(false);
  const cooldownRef = useRef(false);

  /* ─── refs for visualization ─── */
  const barsContainerRef = useRef<HTMLDivElement>(null);
  const barsDataRef = useRef(new Float32Array(BAR_COUNT));
  const vizFrameRef = useRef(0);

  /* ─── derived status ─── */
  const effectiveStatus = isRecording ? 'listening' : store.status;
  const cfg = STATUS_MAP[effectiveStatus] || STATUS_MAP.idle;
  const isActive = effectiveStatus !== 'idle';

  /* ─── toast from new messages ─── */
  useEffect(() => {
    const msgs = store.messages;
    if (msgs.length > prevMsgCountRef.current) {
      const newMsgs = msgs.slice(prevMsgCountRef.current);
      for (const msg of newMsgs) {
        if (msg.role === 'user') continue;
        const id = msg.id;
        const type = msg.role === 'system'
          ? (msg.text.toLowerCase().includes('fail') || msg.text.toLowerCase().includes('error') ? 'error' : 'success')
          : 'info';
        // Truncate long messages for toast
        const text = msg.text.length > 80 ? msg.text.slice(0, 77) + '...' : msg.text;
        setToasts(prev => [...prev.slice(-2), { id, text, type }]);
        // Auto-dismiss after 4s
        setTimeout(() => {
          setToasts(prev => prev.map(t => t.id === id ? { ...t, exiting: true } : t));
          setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 300);
        }, 4000);
      }
    }
    prevMsgCountRef.current = msgs.length;
  }, [store.messages.length]);

  /* ─── audio visualization loop ─── */
  useEffect(() => {
    const tick = () => {
      const analyser = analyserRef.current;
      const container = barsContainerRef.current;
      if (analyser && container) {
        const data = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(data);
        const bars = barsDataRef.current;
        for (let i = 0; i < BAR_COUNT; i++) {
          const bin = Math.floor((i / BAR_COUNT) * data.length);
          const val = data[bin] / 255;
          bars[i] = bars[i] * 0.6 + val * 0.4; // smooth
        }
        // Update DOM directly (no re-render)
        const children = container.children;
        for (let i = 0; i < children.length && i < BAR_COUNT; i++) {
          const inner = children[i]?.firstElementChild as HTMLElement;
          if (!inner) continue;
          const v = bars[i];
          const h = 3 + v * 30;
          inner.style.height = `${h}px`;
          inner.style.opacity = `${0.15 + v * 0.85}`;
        }
      } else {
        // Idle: decay bars
        const bars = barsDataRef.current;
        const container = barsContainerRef.current;
        for (let i = 0; i < BAR_COUNT; i++) bars[i] *= 0.92;
        if (container) {
          const children = container.children;
          for (let i = 0; i < children.length && i < BAR_COUNT; i++) {
            const inner = children[i]?.firstElementChild as HTMLElement;
            if (!inner) continue;
            inner.style.height = `${3 + bars[i] * 30}px`;
            inner.style.opacity = `${0.15 + bars[i] * 0.85}`;
          }
        }
      }
      vizFrameRef.current = requestAnimationFrame(tick);
    };
    vizFrameRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(vizFrameRef.current);
  }, []);

  /* ─── auto-record events ─── */
  useEffect(() => {
    const handler = () => { if (!isRecording) startRecording(); };
    window.addEventListener('jarvis-auto-record', handler);
    return () => window.removeEventListener('jarvis-auto-record', handler);
  }, [isRecording]);

  useEffect(() => {
    const cleanup = window.jarvis.onAgentEvent((ev: string) => {
      if (ev === 'toggle-voice') {
        if (isRecording) stopRecording(); else startRecording();
      }
    });
    return cleanup;
  }, [isRecording]);

  /* ─── downsample ─── */
  const downsampleLinear = (buf: Float32Array, inRate: number, outRate: number): Float32Array => {
    if (inRate <= outRate) return buf;
    const ratio = inRate / outRate;
    const len = Math.floor(buf.length / ratio);
    const out = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const src = i * ratio;
      const idx = Math.floor(src);
      const frac = src - idx;
      out[i] = idx + 1 < buf.length ? buf[idx] * (1 - frac) + buf[idx + 1] * frac : buf[idx];
    }
    return out;
  };

  /* ─── start recording ─── */
  const startRecording = useCallback(async () => {
    if (isRecording || cooldownRef.current) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { sampleRate: 16000, channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });
      mediaRef.current = stream;
      recordStreamRef.current = stream;

      const ctx = new AudioContext({ sampleRate: 16000 });
      ctxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      recordSrcRef.current = src;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.6;
      src.connect(analyser);
      analyserRef.current = analyser;

      // Audio level for orb glow intensity
      const dataArr = new Uint8Array(analyser.frequencyBinCount);
      const updateLevel = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArr);
        const avg = dataArr.reduce((a, b) => a + b, 0) / dataArr.length / 255;
        setAudioLevel(avg);
        levelFrameRef.current = requestAnimationFrame(updateLevel);
      };
      updateLevel();

      const chunks: Float32Array[] = [];
      recordChunksRef.current = chunks;
      silenceFramesRef.current = 0;
      speechDetectedRef.current = false;

      const proc = ctx.createScriptProcessor(4096, 1, 1);
      recordProcRef.current = proc;
      proc.onaudioprocess = e => {
        const ch = e.inputBuffer.getChannelData(0);
        chunks.push(new Float32Array(ch));
        let sumSq = 0;
        for (let i = 0; i < ch.length; i++) sumSq += ch[i] * ch[i];
        const rms = Math.sqrt(sumSq / ch.length);
        if (rms > 0.015) {
          speechDetectedRef.current = true;
          silenceFramesRef.current = 0;
        } else if (speechDetectedRef.current) {
          silenceFramesRef.current++;
          if (silenceFramesRef.current >= 12) finishRecording();
        }
      };
      src.connect(proc);
      proc.connect(ctx.destination);

      setIsRecording(true);
      window.jarvis.startVoice();
      store.setStatus('listening');

      autoStopTimerRef.current = setTimeout(() => {
        if (mediaRef.current) finishRecording();
      }, 30000);
    } catch {
      setIsRecording(false);
    }
  }, [isRecording]);

  /* ─── finish recording ─── */
  const finishRecording = useCallback(async () => {
    if (finishingRef.current) return;
    finishingRef.current = true;

    const stream = recordStreamRef.current;
    const ctx = ctxRef.current;
    const proc = recordProcRef.current;
    const src = recordSrcRef.current;
    const chunks = recordChunksRef.current;

    if (!stream && !ctx) { finishingRef.current = false; return; }

    if (autoStopTimerRef.current) { clearTimeout(autoStopTimerRef.current); autoStopTimerRef.current = null; }
    cancelAnimationFrame(levelFrameRef.current);

    if (stream) stream.getTracks().forEach(t => t.stop());
    try { proc?.disconnect(); src?.disconnect(); } catch {}
    analyserRef.current = null;
    mediaRef.current = null;
    recordStreamRef.current = null;
    recordProcRef.current = null;
    recordSrcRef.current = null;

    const len = chunks.reduce((s, c) => s + c.length, 0);
    if (len > 0 && ctx) {
      const merged = new Float32Array(len);
      let off = 0;
      for (const c of chunks) { merged.set(c, off); off += c.length; }

      const TARGET = 16000;
      let samples = ctx.sampleRate > TARGET ? downsampleLinear(merged, ctx.sampleRate, TARGET) : merged;

      // Normalize
      let peak = 0;
      for (let i = 0; i < samples.length; i++) { const a = Math.abs(samples[i]); if (a > peak) peak = a; }
      if (peak > 0 && peak < 0.5) {
        const gain = Math.min(0.95 / peak, 4.0);
        for (let i = 0; i < samples.length; i++) samples[i] *= gain;
      }

      const pcm = new Int16Array(samples.length);
      for (let i = 0; i < samples.length; i++) {
        const v = Math.max(-1, Math.min(1, samples[i]));
        pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
      }

      store.setStatus('thinking');
      await window.jarvis.sendAudio(pcm.buffer);
    }

    ctx?.close().catch(() => {});
    ctxRef.current = null;
    recordChunksRef.current = [];
    setIsRecording(false);
    setAudioLevel(0);
    window.jarvis.stopVoice();

    cooldownRef.current = true;
    setTimeout(() => { cooldownRef.current = false; finishingRef.current = false; }, 1500);
  }, []);

  const stopRecording = useCallback(() => finishRecording(), [finishRecording]);
  const close = () => { window.jarvis.togglePanel(); store.togglePanel(); };
  const toggleMic = () => { if (isRecording) stopRecording(); else startRecording(); };
  const send = () => {
    if (!input.trim()) return;
    agent.sendMessage(input.trim());
    setInput('');
    inputRef.current?.focus();
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  };

  /* ─── pending command (first one) ─── */
  const pendingCmd = store.pendingCommands[0] || null;

  /* ─── bar geometry (static, computed once) ─── */
  const barAngles = useMemo(() =>
    Array.from({ length: BAR_COUNT }, (_, i) => (i / BAR_COUNT) * 360),
  []);

  return (
    <div className="va-reveal fixed inset-0 overflow-hidden select-none flex flex-col"
      style={{ background: `radial-gradient(ellipse 80% 60% at 50% 38%, ${cfg.color}06, var(--bg-void) 70%)` }}>

      {/* ─── Drag region ─── */}
      <div className="drag-region absolute inset-x-0 top-0 h-10 z-50" />

      {/* ─── Window controls ─── */}
      <div className="no-drag absolute top-3 right-3 z-50 flex items-center gap-1">
        <button onClick={() => window.jarvis.minimizeWindow()}
          className="p-1.5 rounded-full transition-all duration-200 hover:bg-white/8 group"
          title="Minimize">
          <Minus className="h-3.5 w-3.5 text-white/25 group-hover:text-white/60 transition-colors" />
        </button>
        <button onClick={close}
          className="p-1.5 rounded-full transition-all duration-200 hover:bg-red-500/15 group"
          title="Close">
          <X className="h-3.5 w-3.5 text-white/25 group-hover:text-red-400 transition-colors" />
        </button>
      </div>

      {/* ─── Ambient particles ─── */}
      {PARTICLES.map((p, i) => (
        <div key={i} className="absolute rounded-full pointer-events-none"
          style={{
            left: p.left, top: p.top,
            width: p.size, height: p.size,
            background: cfg.color,
            opacity: 0.3,
            '--dx': p.dx, '--dy': p.dy,
            animation: `va-particle-drift ${p.duration}s ease-in-out ${p.delay}s infinite`,
          } as React.CSSProperties}
        />
      ))}

      {/* ─── ORB AREA ─── */}
      <div className="flex-1 flex flex-col items-center justify-center" style={{ paddingBottom: 80 }}>
        <div className="relative" style={{ width: ORB_SIZE + 120, height: ORB_SIZE + 120 }}>

          {/* Outer ambient glow */}
          <div className="absolute rounded-full pointer-events-none"
            style={{
              left: '50%', top: '50%',
              width: ORB_SIZE * 2.2, height: ORB_SIZE * 2.2,
              transform: 'translate(-50%, -50%)',
              background: `radial-gradient(circle, ${cfg.glow.replace('0.35', '0.12')}, transparent 70%)`,
              filter: 'blur(30px)',
              animation: isActive ? 'va-breathe-glow 3s ease-in-out infinite' : 'va-breathe-glow 6s ease-in-out infinite',
            }}
          />

          {/* Ring 1 — outer dashed */}
          <svg className="absolute pointer-events-none" style={{
            left: '50%', top: '50%',
            width: ORB_SIZE + 90, height: ORB_SIZE + 90,
            animation: effectiveStatus === 'thinking'
              ? 'va-ring-spin 3s linear infinite'
              : 'va-ring-spin 20s linear infinite',
          }}>
            <circle cx="50%" cy="50%" r={(ORB_SIZE + 86) / 2}
              fill="none" stroke={cfg.color} strokeWidth="0.5"
              strokeDasharray="8 16 4 20" strokeOpacity="0.2" />
          </svg>

          {/* Ring 2 — inner dashed (counter-rotate) */}
          <svg className="absolute pointer-events-none" style={{
            left: '50%', top: '50%',
            width: ORB_SIZE + 50, height: ORB_SIZE + 50,
            animation: effectiveStatus === 'thinking'
              ? 'va-ring-spin-reverse 2.5s linear infinite'
              : 'va-ring-spin-reverse 14s linear infinite',
          }}>
            <circle cx="50%" cy="50%" r={(ORB_SIZE + 46) / 2}
              fill="none" stroke={cfg.color} strokeWidth="0.4"
              strokeDasharray="5 12 3 15" strokeOpacity="0.15" />
          </svg>

          {/* Thinking conic sweep */}
          {effectiveStatus === 'thinking' && (
            <div className="absolute rounded-full pointer-events-none"
              style={{
                left: '50%', top: '50%',
                width: ORB_SIZE + 30, height: ORB_SIZE + 30,
                animation: 'va-think-conic 1.8s linear infinite',
              }}>
              <div className="w-full h-full rounded-full" style={{
                background: `conic-gradient(from 0deg, transparent 0%, ${cfg.color}88 15%, transparent 30%)`,
                mask: 'radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px))',
                WebkitMask: 'radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px))',
              }} />
            </div>
          )}

          {/* Speaking ripples */}
          {effectiveStatus === 'speaking' && [0, 0.6, 1.2].map((d) => (
            <div key={d} className="absolute rounded-full pointer-events-none"
              style={{
                left: '50%', top: '50%',
                width: ORB_SIZE + 20, height: ORB_SIZE + 20,
                border: `1.5px solid ${cfg.color}`,
                animation: `va-ripple-out 2s ease-out ${d}s infinite`,
              }}
            />
          ))}

          {/* Listening expanding rings */}
          {effectiveStatus === 'listening' && [0, 0.5, 1].map((d) => (
            <div key={d} className="absolute rounded-full pointer-events-none"
              style={{
                left: '50%', top: '50%',
                width: ORB_SIZE + 10, height: ORB_SIZE + 10,
                transform: 'translate(-50%, -50%)',
                border: `1px solid ${cfg.color}`,
                opacity: 0.3,
                animation: `va-ripple-out 1.8s ease-out ${d}s infinite`,
              }}
            />
          ))}

          {/* ─── Audio bars (circular) ─── */}
          <div ref={barsContainerRef} className="absolute inset-0 pointer-events-none">
            {barAngles.map((deg, i) => (
              <div key={i} className="absolute" style={{
                left: '50%', top: '50%',
                width: 2.5,
                marginLeft: -1.25,
                height: ORB_RADIUS + 33,
                transform: `rotate(${deg}deg)`,
                transformOrigin: 'top center',
              }}>
                <div className="absolute bottom-0 w-full rounded-full" style={{
                  height: 3,
                  background: `linear-gradient(to bottom, ${cfg.color}, transparent)`,
                  opacity: 0.15,
                  transition: 'none',
                }} />
              </div>
            ))}
          </div>

          {/* ─── Core orb ─── */}
          <div className="absolute rounded-full"
            style={{
              left: '50%', top: '50%',
              width: ORB_SIZE, height: ORB_SIZE,
              animation: effectiveStatus === 'listening'
                ? 'va-listen-pulse 2s ease-in-out infinite'
                : 'va-breathe 4s ease-in-out infinite',
            }}>
            {/* Main gradient */}
            <div className="w-full h-full rounded-full" style={{
              background: `radial-gradient(circle at 35% 30%, ${cfg.color}dd, ${cfg.color}55 55%, ${cfg.color}18 100%)`,
              boxShadow: `
                0 0 40px ${cfg.glow},
                0 0 80px ${cfg.glow.replace('0.35', '0.1')},
                inset 0 -6px 20px rgba(0,0,0,0.25),
                inset 0 3px 12px rgba(255,255,255,0.06)
              `,
            }} />

            {/* Specular highlight */}
            <div className="absolute inset-0 rounded-full overflow-hidden">
              <div className="absolute top-[6%] left-[15%] right-[15%] h-[40%] rounded-full"
                style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.02) 100%)' }} />
            </div>

            {/* Inner rings */}
            <div className="absolute inset-[8px] rounded-full" style={{ border: `1px solid rgba(255,255,255,0.05)` }} />
            <div className="absolute inset-[16px] rounded-full" style={{ border: `1px solid rgba(255,255,255,0.03)` }} />

            {/* Audio-reactive inner glow */}
            {isRecording && (
              <div className="absolute inset-[-10px] rounded-full pointer-events-none transition-opacity duration-100"
                style={{
                  background: `radial-gradient(circle, ${cfg.color}${Math.floor(audioLevel * 80).toString(16).padStart(2, '0')}, transparent 70%)`,
                  filter: 'blur(15px)',
                }}
              />
            )}
          </div>
        </div>

        {/* ─── Status text ─── */}
        <div className="mt-4 text-center" style={{ animation: 'va-status-fade 0.3s ease-out' }} key={effectiveStatus}>
          <h2 className="text-[15px] font-light tracking-[0.35em] uppercase"
            style={{ color: 'rgba(255,255,255,0.6)' }}>
            JARVIS
          </h2>
          <p className="text-[12px] mt-1 font-light tracking-[0.15em]"
            style={{ color: cfg.color, opacity: 0.7 }}>
            {cfg.label}
          </p>
        </div>
      </div>

      {/* ─── Toasts ─── */}
      <div className="absolute left-4 right-4 flex flex-col gap-2 pointer-events-none z-30"
        style={{ bottom: 90 }}>
        {toasts.map(t => (
          <div key={t.id}
            className={t.exiting ? 'va-toast-out' : 'va-toast-in'}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '8px 14px',
              borderRadius: 12,
              background: 'rgba(11, 17, 32, 0.85)',
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
              border: `1px solid ${t.type === 'error' ? 'rgba(240,101,101,0.15)' : t.type === 'success' ? 'rgba(61,214,140,0.15)' : 'rgba(99,140,255,0.1)'}`,
            }}>
            <div className="shrink-0 h-5 w-5 rounded-full flex items-center justify-center"
              style={{
                background: t.type === 'error' ? 'rgba(240,101,101,0.15)' : t.type === 'success' ? 'rgba(61,214,140,0.15)' : 'rgba(99,140,255,0.1)',
              }}>
              {t.type === 'success' && <Check className="h-3 w-3" style={{ color: 'var(--green)' }} />}
              {t.type === 'error' && <X className="h-3 w-3" style={{ color: 'var(--red)' }} />}
              {t.type === 'info' && <div className="h-1.5 w-1.5 rounded-full" style={{ background: 'var(--accent)' }} />}
            </div>
            <span className="text-[11px] font-light leading-snug" style={{ color: 'var(--text-secondary)' }}>
              {t.text}
            </span>
          </div>
        ))}
      </div>

      {/* ─── Command approval overlay ─── */}
      {pendingCmd && (
        <div className="va-approval-in absolute left-4 right-4 z-40"
          style={{ bottom: 90 }}>
          <div style={{
            padding: '14px 16px',
            borderRadius: 16,
            background: 'rgba(11, 17, 32, 0.92)',
            backdropFilter: 'blur(24px)',
            WebkitBackdropFilter: 'blur(24px)',
            border: '1px solid rgba(240,180,41,0.15)',
          }}>
            <div className="flex items-center gap-2 mb-2">
              <Shield className="h-3.5 w-3.5" style={{ color: 'var(--amber)' }} />
              <span className="text-[11px] font-medium tracking-wider uppercase" style={{ color: 'var(--amber)', opacity: 0.8 }}>
                Approval Required
              </span>
            </div>
            <p className="text-[12px] font-light mb-3" style={{ color: 'var(--text-primary)', opacity: 0.8 }}>
              {pendingCmd.description || pendingCmd.command}
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 text-[10px] px-2.5 py-1.5 rounded-lg font-mono truncate"
                style={{ background: 'rgba(255,255,255,0.03)', color: 'var(--text-muted)', border: '1px solid var(--border-subtle)' }}>
                {pendingCmd.command}
              </code>
              <button onClick={() => agent.approveCommand(pendingCmd.commandId)}
                className="no-drag shrink-0 px-3 py-1.5 rounded-lg text-[10px] font-semibold transition-all active:scale-95"
                style={{ background: 'rgba(61,214,140,0.12)', color: 'var(--green)', border: '1px solid rgba(61,214,140,0.2)' }}>
                Approve
              </button>
              <button onClick={() => agent.rejectCommand(pendingCmd.commandId)}
                className="no-drag shrink-0 px-3 py-1.5 rounded-lg text-[10px] font-semibold transition-all active:scale-95"
                style={{ background: 'rgba(240,101,101,0.08)', color: 'var(--red)', border: '1px solid rgba(240,101,101,0.12)' }}>
                Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Controls ─── */}
      <div className="no-drag absolute bottom-0 inset-x-0 pb-4 pt-3 px-4 z-40"
        style={{ background: 'linear-gradient(to top, var(--bg-void) 40%, transparent)' }}>

        {/* Text input row */}
        <div className="flex items-center gap-2 mb-3">
          {/* Mic button */}
          <button onClick={toggleMic}
            className="relative shrink-0 flex items-center justify-center rounded-full transition-all duration-300 active:scale-95"
            style={{
              width: 42, height: 42,
              background: isRecording
                ? 'rgba(240,101,101,0.15)'
                : `linear-gradient(135deg, ${cfg.color}15, ${cfg.color}08)`,
              border: `1px solid ${isRecording ? 'rgba(240,101,101,0.3)' : `${cfg.color}15`}`,
            }}>
            {isRecording
              ? <MicOff className="h-4 w-4" style={{ color: 'var(--red)' }} />
              : <Mic className="h-4 w-4" style={{ color: cfg.color, opacity: 0.7 }} />
            }
            {isRecording && (
              <span className="absolute inset-0 rounded-full" style={{ animation: 'va-mic-ring 1.5s ease-out infinite' }} />
            )}
          </button>

          {/* Input */}
          <div className="flex-1 flex items-center rounded-full overflow-hidden transition-all duration-200"
            style={{
              background: 'rgba(99,140,255,0.04)',
              border: '1px solid rgba(99,140,255,0.08)',
            }}>
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={onKey}
              placeholder="Type a command..."
              className="flex-1 bg-transparent px-3.5 py-2 text-[12px] outline-none font-light tracking-wide"
              style={{ color: 'var(--text-primary)', caretColor: cfg.color }}
            />
            {input.trim() && (
              <button onClick={send}
                className="shrink-0 p-2 mr-0.5 rounded-full transition-all active:scale-90"
                style={{ color: cfg.color }}>
                <Send className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* End button */}
          <button onClick={close}
            className="shrink-0 flex items-center justify-center rounded-full transition-all duration-300 active:scale-95 hover:brightness-110"
            style={{
              width: 42, height: 42,
              background: 'linear-gradient(135deg, rgba(240,101,101,0.15), rgba(240,101,101,0.06))',
              border: '1px solid rgba(240,101,101,0.15)',
            }}>
            <PhoneOff className="h-4 w-4" style={{ color: 'var(--red)', opacity: 0.7 }} />
          </button>
        </div>

        {/* Hint */}
        <div className="flex justify-center pointer-events-none">
          <span className="text-[8px] font-mono tracking-[2px] uppercase" style={{ color: 'var(--text-muted)', opacity: 0.4 }}>
            Enter to send · ⌘⇧J voice
          </span>
        </div>
      </div>
    </div>
  );
}
