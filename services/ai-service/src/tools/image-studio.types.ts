export type ImageFormat = 'png' | 'jpeg' | 'jpg' | 'webp' | 'avif' | 'tiff' | 'gif';

export interface EnhanceOptions {
  upscale?: 2 | 3 | 4;
  sharpen?: boolean;
  denoise?: boolean;
  autoContrast?: boolean;
  autoBrightness?: boolean;
}

export interface CompressOptions {
  quality?: number; // 1-100
  format?: ImageFormat;
}

export interface SmartCropPreset {
  id: string;
  label: string;
  width: number;
  height: number;
}

export const SMART_CROP_PRESETS: SmartCropPreset[] = [
  { id: 'instagram-square', label: 'Instagram Square', width: 1080, height: 1080 },
  { id: 'instagram-story', label: 'Instagram Story', width: 1080, height: 1920 },
  { id: 'linkedin-cover', label: 'LinkedIn Cover', width: 1584, height: 396 },
  { id: 'youtube-thumb', label: 'YouTube Thumbnail', width: 1280, height: 720 },
  { id: 'twitter-header', label: 'Twitter/X Header', width: 1500, height: 500 },
  { id: 'og-image', label: 'Open Graph', width: 1200, height: 630 },
];

export interface PaletteColor {
  hex: string;
  rgb: string;
  hsl: string;
}

export interface ImageStudioBinaryResult {
  filename: string;
  mimeType: string;
  content: string; // base64
  meta?: Record<string, unknown>;
}
