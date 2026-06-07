import { Injectable, Logger } from '@nestjs/common';
import * as path from 'path';
import * as fs from 'fs';
import sharp = require('sharp');
import archiver = require('archiver');
import { PassThrough } from 'stream';
import exifr from 'exifr';
import toIco = require('to-ico');
import {
  EnhanceOptions,
  CompressOptions,
  ImageFormat,
  SMART_CROP_PRESETS,
  PaletteColor,
} from './image-studio.types';

const BG_CACHE_DIR = path.resolve(process.cwd(), '.cache/bg-removal');

@Injectable()
export class ImageStudioService {
  private readonly logger = new Logger(ImageStudioService.name);
  private bgRemovalFn:
    | ((input: Buffer | Blob) => Promise<Blob>)
    | null = null;

  constructor() {
    try {
      if (!fs.existsSync(BG_CACHE_DIR)) {
        fs.mkdirSync(BG_CACHE_DIR, { recursive: true });
      }
    } catch (err) {
      this.logger.warn(`Could not create bg-removal cache dir: ${(err as Error).message}`);
    }
  }

  // ─── Enhance ─────────────────────────────────────────────────────
  async enhance(buffer: Buffer, opts: EnhanceOptions = {}) {
    let img = sharp(buffer, { failOn: 'none' });
    const meta = await img.metadata();
    const baseW = meta.width || 0;
    const baseH = meta.height || 0;

    if (opts.upscale && opts.upscale > 1) {
      img = img.resize({
        width: Math.round(baseW * opts.upscale),
        height: Math.round(baseH * opts.upscale),
        kernel: 'lanczos3',
      });
    }
    if (opts.denoise) img = img.median(1);
    if (opts.sharpen) img = img.sharpen();
    if (opts.autoContrast) img = img.normalise();
    if (opts.autoBrightness) img = img.modulate({ brightness: 1.08 });

    const out = await img.png().toBuffer({ resolveWithObject: true });
    return {
      buffer: out.data,
      format: 'png' as ImageFormat,
      width: out.info.width,
      height: out.info.height,
      size: out.data.length,
      originalWidth: baseW,
      originalHeight: baseH,
    };
  }

  // ─── Compress ────────────────────────────────────────────────────
  async compress(buffer: Buffer, opts: CompressOptions = {}) {
    const quality = Math.max(1, Math.min(100, opts.quality ?? 75));
    const format = (opts.format ?? 'jpeg') as ImageFormat;
    const originalSize = buffer.length;

    let img = sharp(buffer, { failOn: 'none' });
    img = this.applyFormat(img, format, quality);
    const out = await img.toBuffer();
    return {
      buffer: out,
      format,
      originalSize,
      compressedSize: out.length,
      ratio: +(out.length / originalSize).toFixed(3),
    };
  }

  // ─── Convert ─────────────────────────────────────────────────────
  async convert(buffer: Buffer, targetFormat: ImageFormat, opts: { quality?: number } = {}) {
    let img = sharp(buffer, { failOn: 'none', animated: targetFormat === 'gif' || targetFormat === 'webp' });
    img = this.applyFormat(img, targetFormat, opts.quality ?? 90);
    const out = await img.toBuffer();
    return { buffer: out, format: targetFormat };
  }

  private applyFormat(
    img: sharp.Sharp,
    format: ImageFormat,
    quality: number,
  ): sharp.Sharp {
    switch (format) {
      case 'png':
        return img.png({ quality, compressionLevel: 9 });
      case 'jpeg':
      case 'jpg':
        return img.jpeg({ quality, mozjpeg: true });
      case 'webp':
        return img.webp({ quality });
      case 'avif':
        return img.avif({ quality });
      case 'tiff':
        return img.tiff({ quality });
      case 'gif':
        return img.gif();
      default:
        return img.jpeg({ quality });
    }
  }

  // ─── Background Removal ─────────────────────────────────────────
  async removeBackground(buffer: Buffer): Promise<{ buffer: Buffer }> {
    if (!this.bgRemovalFn) {
      try {
        // Dynamic import because it's ESM-only
        const mod: any = await (new Function('m', 'return import(m)') as any)(
          '@imgly/background-removal-node',
        );
        const removeBackground = mod.removeBackground || mod.default?.removeBackground;
        this.bgRemovalFn = (input: Buffer | Blob) =>
          removeBackground(input, {
            publicPath: `file://${BG_CACHE_DIR}/`,
            debug: false,
          });
      } catch (err) {
        throw new Error(
          `Background removal model not available: ${(err as Error).message}`,
        );
      }
    }

    // Pre-normalize to PNG for the model
    const normalized = await sharp(buffer, { failOn: 'none' }).png().toBuffer();
    const blob = await this.bgRemovalFn!(normalized);
    const arrayBuf = await (blob as Blob).arrayBuffer();
    return { buffer: Buffer.from(arrayBuf) };
  }

  // ─── Smart Crop ─────────────────────────────────────────────────
  async smartCrop(buffer: Buffer, presetId: string) {
    const preset = SMART_CROP_PRESETS.find((p) => p.id === presetId);
    if (!preset) throw new Error(`Unknown preset: ${presetId}`);
    const out = await sharp(buffer, { failOn: 'none' })
      .resize(preset.width, preset.height, {
        fit: 'cover',
        position: sharp.strategy.attention,
      })
      .png()
      .toBuffer();
    return { buffer: out, width: preset.width, height: preset.height, preset: preset.id };
  }

  // ─── Favicon / App Icon Pack ────────────────────────────────────
  async faviconPack(buffer: Buffer): Promise<{ zip: Buffer }> {
    const sizes = [16, 32, 48, 64, 128, 180, 192, 256, 512];
    const pngs: Record<number, Buffer> = {};
    for (const size of sizes) {
      pngs[size] = await sharp(buffer, { failOn: 'none' })
        .resize(size, size, { fit: 'cover' })
        .png()
        .toBuffer();
    }
    const ico = await toIco([pngs[16], pngs[32], pngs[48]]);

    const manifest = {
      name: 'App',
      short_name: 'App',
      icons: [
        { src: '/android-chrome-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/android-chrome-512.png', sizes: '512x512', type: 'image/png' },
      ],
      theme_color: '#ffffff',
      background_color: '#ffffff',
      display: 'standalone',
    };

    return new Promise((resolve, reject) => {
      const archive = archiver('zip', { zlib: { level: 9 } });
      const pass = new PassThrough();
      const chunks: Buffer[] = [];
      pass.on('data', (c) => chunks.push(c as Buffer));
      pass.on('end', () => resolve({ zip: Buffer.concat(chunks) }));
      archive.on('error', reject);
      archive.pipe(pass);

      archive.append(ico, { name: 'favicon.ico' });
      archive.append(pngs[180], { name: 'apple-touch-icon.png' });
      archive.append(pngs[192], { name: 'android-chrome-192.png' });
      archive.append(pngs[512], { name: 'android-chrome-512.png' });
      archive.append(pngs[32], { name: 'favicon-32x32.png' });
      archive.append(pngs[16], { name: 'favicon-16x16.png' });
      archive.append(JSON.stringify(manifest, null, 2), { name: 'manifest.json' });
      archive.finalize();
    });
  }

  // ─── Palette Extraction ─────────────────────────────────────────
  async extractPalette(buffer: Buffer, count = 5) {
    // Quantize by resizing small and bucketing colors
    const { data, info } = await sharp(buffer, { failOn: 'none' })
      .resize(100, 100, { fit: 'inside' })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const buckets = new Map<string, { r: number; g: number; b: number; n: number }>();
    for (let i = 0; i < data.length; i += info.channels) {
      const r = data[i],
        g = data[i + 1],
        b = data[i + 2];
      // Bucket by 5-bit per channel
      const key = `${r >> 3}:${g >> 3}:${b >> 3}`;
      const e = buckets.get(key);
      if (e) {
        e.r += r;
        e.g += g;
        e.b += b;
        e.n += 1;
      } else {
        buckets.set(key, { r, g, b, n: 1 });
      }
    }
    const sorted = Array.from(buckets.values()).sort((a, b) => b.n - a.n).slice(0, count);
    const colors: PaletteColor[] = sorted.map((c) => {
      const r = Math.round(c.r / c.n);
      const g = Math.round(c.g / c.n);
      const b = Math.round(c.b / c.n);
      return {
        hex: this.rgbToHex(r, g, b),
        rgb: `rgb(${r}, ${g}, ${b})`,
        hsl: this.rgbToHsl(r, g, b),
      };
    });
    const cssVariables =
      ':root {\n' +
      colors.map((c, i) => `  --color-${i + 1}: ${c.hex};`).join('\n') +
      '\n}';
    return { colors, cssVariables };
  }

  private rgbToHex(r: number, g: number, b: number) {
    return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
  }

  private rgbToHsl(r: number, g: number, b: number) {
    const rn = r / 255,
      gn = g / 255,
      bn = b / 255;
    const max = Math.max(rn, gn, bn),
      min = Math.min(rn, gn, bn);
    let h = 0;
    const l = (max + min) / 2;
    const s = max === min ? 0 : l > 0.5 ? (max - min) / (2 - max - min) : (max - min) / (max + min);
    if (max !== min) {
      switch (max) {
        case rn:
          h = (gn - bn) / (max - min) + (gn < bn ? 6 : 0);
          break;
        case gn:
          h = (bn - rn) / (max - min) + 2;
          break;
        case bn:
          h = (rn - gn) / (max - min) + 4;
          break;
      }
      h *= 60;
    }
    return `hsl(${Math.round(h)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
  }

  // ─── EXIF ───────────────────────────────────────────────────────
  async readExif(buffer: Buffer) {
    try {
      const metadata = await exifr.parse(buffer, { gps: true, tiff: true, xmp: true, iptc: true });
      return { metadata: metadata ?? {} };
    } catch (err) {
      return { metadata: {}, error: (err as Error).message };
    }
  }

  async stripExif(buffer: Buffer) {
    // By default sharp drops metadata unless .withMetadata() is called
    const out = await sharp(buffer, { failOn: 'none' }).rotate().toBuffer();
    return { buffer: out };
  }

  // ─── Base64 / Data URL ─────────────────────────────────────────
  toDataUrl(buffer: Buffer, mime: string) {
    return { dataUrl: `data:${mime};base64,${buffer.toString('base64')}` };
  }

  fromDataUrl(dataUrl: string) {
    const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
    if (!match) throw new Error('Invalid data URL');
    return { buffer: Buffer.from(match[2], 'base64'), mime: match[1] };
  }

  // ─── Batch ──────────────────────────────────────────────────────
  async batch(
    files: { buffer: Buffer; originalname: string }[],
    operation: 'compress' | 'convert' | 'enhance' | 'strip-exif',
    opts: any = {},
  ): Promise<{ zip: Buffer; manifest: any }> {
    const manifest: any[] = [];
    const processed: { name: string; buffer: Buffer }[] = [];
    for (const f of files) {
      try {
        let result: Buffer;
        let ext = path.extname(f.originalname) || '.png';
        const base = path.basename(f.originalname, ext);
        if (operation === 'compress') {
          const r = await this.compress(f.buffer, opts);
          result = r.buffer;
          ext = '.' + (r.format === 'jpeg' ? 'jpg' : r.format);
          manifest.push({
            name: f.originalname,
            originalSize: r.originalSize,
            compressedSize: r.compressedSize,
          });
        } else if (operation === 'convert') {
          const r = await this.convert(f.buffer, opts.format ?? 'webp', opts);
          result = r.buffer;
          ext = '.' + (r.format === 'jpeg' ? 'jpg' : r.format);
          manifest.push({ name: f.originalname, format: r.format });
        } else if (operation === 'enhance') {
          const r = await this.enhance(f.buffer, opts);
          result = r.buffer;
          ext = '.png';
          manifest.push({ name: f.originalname, width: r.width, height: r.height });
        } else {
          const r = await this.stripExif(f.buffer);
          result = r.buffer;
          manifest.push({ name: f.originalname, stripped: true });
        }
        processed.push({ name: `${base}${ext}`, buffer: result });
      } catch (err) {
        manifest.push({ name: f.originalname, error: (err as Error).message });
      }
    }

    return new Promise((resolve, reject) => {
      const archive = archiver('zip', { zlib: { level: 9 } });
      const pass = new PassThrough();
      const chunks: Buffer[] = [];
      pass.on('data', (c) => chunks.push(c as Buffer));
      pass.on('end', () => resolve({ zip: Buffer.concat(chunks), manifest }));
      archive.on('error', reject);
      archive.pipe(pass);
      for (const p of processed) archive.append(p.buffer, { name: p.name });
      archive.append(JSON.stringify(manifest, null, 2), { name: 'manifest.json' });
      archive.finalize();
    });
  }
}
