export interface TranscribeResult {
  text: string;
  language: string;
  confidence: number;
  duration: number;
}

export interface SynthesizeDto {
  text: string;
  voice?: string;
  speed?: number;
}

export interface VoiceStreamEvent {
  type: 'listening' | 'transcribing' | 'processing' | 'speaking' | 'idle' | 'error';
  data?: unknown;
}
