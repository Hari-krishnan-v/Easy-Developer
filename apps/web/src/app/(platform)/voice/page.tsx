'use client';

import { useEffect, useRef } from 'react';
import { useVoice } from '@/hooks/use-voice';
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Send,
  Trash2,
  Loader2,
  Radio,
  Cpu,
  CheckCircle2,
  XCircle,
  Bot,
  User,
  Square,
} from 'lucide-react';

export default function VoicePage() {
  const {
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
    stopSpeaking,
    clearMessages,
    setTranscript,
  } = useVoice();

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  const handleSend = () => {
    const text = transcript.trim();
    if (text) {
      if (isListening) stopListening();
      sendMessage(text);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] animate-fade-in-up">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-bold">Voice Assistant</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Talk to the AI using your microphone
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* Engine status pills */}
          <StatusPill
            label="STT"
            engine={serviceStatus?.stt?.engine || 'web-speech-api'}
            icon={<Mic className="h-3 w-3" />}
          />
          <StatusPill
            label="TTS"
            engine={serviceStatus?.tts?.engine || 'web-speech-synthesis'}
            icon={<Volume2 className="h-3 w-3" />}
          />
          {messages.length > 0 && (
            <button
              onClick={clearMessages}
              className="flex items-center gap-1.5 rounded-lg border border-border/50 px-2.5 py-1.5 text-xs text-muted-foreground hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 transition-colors"
            >
              <Trash2 className="h-3 w-3" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Messages area */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto rounded-xl border border-border/50 bg-card/50 p-4 space-y-4"
      >
        {messages.length === 0 && !isListening && (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="relative mb-6">
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 border-2 border-primary/20">
                <Mic className="h-8 w-8 text-primary/50" />
              </div>
              <div className="absolute -inset-3 rounded-full border-2 border-dashed border-primary/10 animate-[spin_20s_linear_infinite]" />
            </div>
            <h2 className="text-lg font-semibold">Ready to chat</h2>
            <p className="text-sm text-muted-foreground mt-1 max-w-sm">
              Type a message below or click the microphone to speak.
              Voice requires internet (Chrome Web Speech API).
            </p>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex items-start gap-3 animate-fade-in-up ${
              msg.role === 'user' ? 'flex-row-reverse' : ''
            }`}
          >
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                msg.role === 'user'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-accent text-muted-foreground'
              }`}
            >
              {msg.role === 'user' ? (
                <User className="h-4 w-4" />
              ) : (
                <Bot className="h-4 w-4" />
              )}
            </div>
            <div
              className={`max-w-[75%] rounded-2xl px-4 py-2.5 ${
                msg.role === 'user'
                  ? 'bg-primary text-primary-foreground rounded-br-sm'
                  : 'bg-accent rounded-bl-sm'
              }`}
            >
              <p className="text-sm leading-relaxed">{msg.text}</p>
              <p
                className={`text-[10px] mt-1 ${
                  msg.role === 'user' ? 'text-primary-foreground/60' : 'text-muted-foreground/60'
                }`}
              >
                {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          </div>
        ))}

        {/* Processing indicator */}
        {isProcessing && (
          <div className="flex items-start gap-3 animate-fade-in">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-muted-foreground">
              <Bot className="h-4 w-4" />
            </div>
            <div className="rounded-2xl bg-accent rounded-bl-sm px-4 py-3">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Thinking...
              </div>
            </div>
          </div>
        )}

        {/* Speaking indicator */}
        {isSpeaking && (
          <div className="flex items-center justify-center gap-2 text-xs text-primary">
            <div className="flex items-center gap-1">
              <span className="h-2 w-0.5 rounded-full bg-primary animate-pulse" style={{ animationDelay: '0ms' }} />
              <span className="h-3 w-0.5 rounded-full bg-primary animate-pulse" style={{ animationDelay: '150ms' }} />
              <span className="h-4 w-0.5 rounded-full bg-primary animate-pulse" style={{ animationDelay: '300ms' }} />
              <span className="h-3 w-0.5 rounded-full bg-primary animate-pulse" style={{ animationDelay: '150ms' }} />
              <span className="h-2 w-0.5 rounded-full bg-primary animate-pulse" style={{ animationDelay: '0ms' }} />
            </div>
            Speaking...
            <button
              onClick={stopSpeaking}
              className="ml-1 rounded-md p-1 hover:bg-destructive/10 hover:text-destructive transition-colors"
            >
              <Square className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="mt-2 flex items-center gap-2 rounded-lg bg-destructive/10 border border-destructive/20 px-3 py-2 text-xs text-destructive">
          <XCircle className="h-3.5 w-3.5 shrink-0" />
          {error}
        </div>
      )}

      {/* Input area */}
      <div className="mt-3 space-y-3">
        {/* Live transcript preview */}
        {(isListening || transcript || interimTranscript) && (
          <div className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-3">
            <div className="flex items-center gap-2 mb-1.5">
              <Radio className="h-3 w-3 text-primary animate-pulse" />
              <span className="text-[10px] font-medium uppercase tracking-wider text-primary/70">
                {isListening ? 'Listening...' : 'Transcript'}
              </span>
            </div>
            <p className="text-sm">
              {transcript}
              {interimTranscript && (
                <span className="text-muted-foreground/60 italic"> {interimTranscript}</span>
              )}
              {!transcript && !interimTranscript && (
                <span className="text-muted-foreground/40 italic">Speak now...</span>
              )}
            </p>
          </div>
        )}

        {/* Volume meter */}
        {isListening && (
          <div className="h-1 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-primary transition-all duration-100"
              style={{ width: `${volume * 100}%` }}
            />
          </div>
        )}

        {/* Controls */}
        <div className="flex items-center gap-3">
          {/* Mic button */}
          <button
            onClick={isListening ? stopListening : startListening}
            disabled={isProcessing}
            className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-all duration-300 ${
              isListening
                ? 'bg-red-500 text-white shadow-lg shadow-red-500/25 scale-110'
                : 'bg-primary text-primary-foreground hover:bg-primary/90 hover:scale-105'
            } disabled:opacity-50 disabled:scale-100`}
          >
            {isListening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            {isListening && (
              <span className="absolute -inset-1 rounded-full border-2 border-red-500/30 animate-ping" />
            )}
          </button>

          {/* Text input */}
          <div className="flex-1 flex items-center gap-2 rounded-xl border border-border/50 bg-background px-3 py-2 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary/25 transition-all">
            <input
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={isListening ? 'Listening... or type here' : 'Type a message or click the mic'}
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/50"
              disabled={isProcessing}
            />
            {isSpeaking && (
              <button
                onClick={stopSpeaking}
                className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                title="Stop speaking"
              >
                <VolumeX className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Send button */}
          <button
            onClick={handleSend}
            disabled={!transcript.trim() || isProcessing}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-all hover:scale-105 disabled:scale-100"
          >
            {isProcessing ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Send className="h-5 w-5" />
            )}
          </button>
        </div>

        {/* Keyboard hint */}
        <p className="text-center text-[10px] text-muted-foreground/50">
          Press <kbd className="rounded border border-border/30 px-1 py-0.5 font-mono">Enter</kbd> to
          send &middot; Mic requires internet &middot; Typing always works offline
        </p>
      </div>
    </div>
  );
}

function StatusPill({
  label,
  engine,
  icon,
}: {
  label: string;
  engine: string;
  icon: React.ReactNode;
}) {
  const isNative = engine.includes('whisper') || engine.includes('piper');
  return (
    <div
      className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium ${
        isNative
          ? 'border-green-500/20 bg-green-500/10 text-green-500'
          : 'border-border/50 bg-muted/50 text-muted-foreground'
      }`}
      title={`${label}: ${engine}`}
    >
      {icon}
      {label}
      <span className="opacity-60">({engine.split('-').slice(-1)[0]})</span>
    </div>
  );
}
