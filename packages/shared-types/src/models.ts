export interface LlmModel {
  id: string;
  name: string;
  provider: 'ollama';
  size: number;
  quantization?: string;
  parameters?: number;
  isLoaded: boolean;
  capabilities: ('code' | 'general' | 'embedding' | 'security')[];
}

export interface ModelRecommendation {
  tier: 1 | 2 | 3;
  ram: number;
  vram: number;
  models: {
    role: string;
    modelId: string;
    reason: string;
  }[];
}

export type HardwareTier = 'minimum' | 'recommended' | 'power';

export interface HardwareInfo {
  tier: HardwareTier;
  totalRam: number;
  availableRam: number;
  gpuVram?: number;
  gpuName?: string;
  cpuCores: number;
  platform: string;
  arch: string;
}
