'use client';

import { useMemo, useRef, useState } from 'react';
import { aiClient } from '@/lib/api-client';
import {
  Image as ImageIcon,
  Upload,
  Sparkles,
  Download,
  Minimize2,
  Repeat,
  Scissors,
  Crop,
  Palette,
  Info,
  Layers,
  Code2,
  Loader2,
} from 'lucide-react';

type Tab =
  | 'enhance'
  | 'compress'
  | 'convert'
  | 'cutout'
  | 'smart-crop'
  | 'favicon'
  | 'palette'
  | 'exif'
  | 'batch'
  | 'base64';

const TABS: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'enhance', label: 'Enhance', icon: Sparkles },
  { id: 'compress', label: 'Compress', icon: Minimize2 },
  { id: 'convert', label: 'Convert', icon: Repeat },
  { id: 'cutout', label: 'Cutout', icon: Scissors },
  { id: 'smart-crop', label: 'Smart Crop', icon: Crop },
  { id: 'favicon', label: 'Favicon Pack', icon: Layers },
  { id: 'palette', label: 'Palette', icon: Palette },
  { id: 'exif', label: 'EXIF', icon: Info },
  { id: 'batch', label: 'Batch', icon: Upload },
  { id: 'base64', label: 'Base64', icon: Code2 },
];

type BinaryResult = {
  filename: string;
  mimeType: string;
  content: string;
  meta?: Record<string, unknown>;
};

const PRESETS = [
  { id: 'instagram-square', label: 'Instagram Square (1080×1080)' },
  { id: 'instagram-story', label: 'Instagram Story (1080×1920)' },
  { id: 'linkedin-cover', label: 'LinkedIn Cover (1584×396)' },
  { id: 'youtube-thumb', label: 'YouTube Thumb (1280×720)' },
  { id: 'twitter-header', label: 'Twitter Header (1500×500)' },
  { id: 'og-image', label: 'OG Image (1200×630)' },
];

function base64ToBlob(b64: string, mime: string) {
  const bytes = atob(b64);
  const arr = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

export default function ImageStudioPage() {
  const [tab, setTab] = useState<Tab>('enhance');
  const [file, setFile] = useState<File | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [result, setResult] = useState<BinaryResult | null>(null);
  const [jsonResult, setJsonResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);

  // Enhance options
  const [upscale, setUpscale] = useState<'1' | '2' | '3' | '4'>('2');
  const [sharpen, setSharpen] = useState(true);
  const [denoise, setDenoise] = useState(false);
  const [autoContrast, setAutoContrast] = useState(true);
  const [autoBrightness, setAutoBrightness] = useState(false);

  // Compress
  const [quality, setQuality] = useState(75);
  const [compressFormat, setCompressFormat] = useState<'jpeg' | 'webp' | 'avif' | 'png'>('jpeg');

  // Convert
  const [convertFormat, setConvertFormat] = useState<'png' | 'jpeg' | 'webp' | 'avif' | 'tiff' | 'gif'>('webp');

  // Smart crop
  const [preset, setPreset] = useState('og-image');

  // Batch
  const [batchOp, setBatchOp] = useState<'compress' | 'convert' | 'enhance' | 'strip-exif'>('compress');

  const inputRef = useRef<HTMLInputElement>(null);
  const filesInputRef = useRef<HTMLInputElement>(null);

  const pickFile = (f: File | null) => {
    setResult(null);
    setResultUrl(null);
    setJsonResult(null);
    setError(null);
    setFile(f);
    if (f) setPreviewUrl(URL.createObjectURL(f));
    else setPreviewUrl(null);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const dropped = Array.from(e.dataTransfer.files || []);
    if (tab === 'batch') setFiles(dropped);
    else if (dropped[0]) pickFile(dropped[0]);
  };

  const unwrap = (res: any) => res.data?.data ?? res.data;

  const postFile = async (endpoint: string, extra: Record<string, string> = {}) => {
    if (!file) {
      setError('Pick an image first.');
      return null;
    }
    setLoading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      for (const [k, v] of Object.entries(extra)) fd.append(k, v);
      const res = await aiClient.post(`/tools/image-studio/${endpoint}`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return unwrap(res);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Request failed');
      return null;
    } finally {
      setLoading(false);
    }
  };

  const handleBinary = (payload: BinaryResult | null) => {
    if (!payload) return;
    setResult(payload);
    const blob = base64ToBlob(payload.content, payload.mimeType);
    setResultUrl(URL.createObjectURL(blob));
  };

  const downloadResult = () => {
    if (!result) return;
    const blob = base64ToBlob(result.content, result.mimeType);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = result.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Actions
  const runEnhance = async () => {
    const options = {
      upscale: Number(upscale) > 1 ? Number(upscale) : undefined,
      sharpen,
      denoise,
      autoContrast,
      autoBrightness,
    };
    handleBinary(await postFile('enhance', { options: JSON.stringify(options) }));
  };

  const runCompress = async () => {
    handleBinary(
      await postFile('compress', {
        options: JSON.stringify({ quality, format: compressFormat }),
      }),
    );
  };

  const runConvert = async () => {
    handleBinary(await postFile('convert', { format: convertFormat }));
  };

  const runCutout = async () => {
    handleBinary(await postFile('cutout'));
  };

  const runSmartCrop = async () => {
    handleBinary(await postFile('smart-crop', { preset }));
  };

  const runFavicon = async () => {
    handleBinary(await postFile('favicon-pack'));
  };

  const runPalette = async () => {
    const r = await postFile('palette', { count: '5' });
    setJsonResult(r);
  };

  const runExif = async () => {
    const r = await postFile('exif');
    setJsonResult(r);
  };

  const runStripExif = async () => {
    handleBinary(await postFile('strip-exif'));
  };

  const runToDataUrl = async () => {
    const r = await postFile('to-data-url');
    setJsonResult(r);
  };

  const runBatch = async () => {
    if (files.length === 0) {
      setError('Add at least one file.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const fd = new FormData();
      for (const f of files) fd.append('files', f);
      fd.append('operation', batchOp);
      fd.append('options', JSON.stringify({ quality, format: compressFormat }));
      const res = await aiClient.post('/tools/image-studio/batch', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      handleBinary(unwrap(res));
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Batch failed');
    } finally {
      setLoading(false);
    }
  };

  const isBinaryTab = useMemo(
    () => !['palette', 'exif', 'base64'].includes(tab),
    [tab],
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex items-center gap-2">
        <ImageIcon className="h-5 w-5 text-pink-400" />
        <h1 className="text-2xl font-bold tracking-tight">Image Studio</h1>
      </div>
      <p className="text-sm text-muted-foreground">
        Enhance, compress, convert, and cut out images — plus favicon packs, palettes, EXIF tools, and batch mode. Fully self-hosted.
      </p>

      <div className="grid gap-6 md:grid-cols-[220px_1fr]">
        {/* Sidebar tabs */}
        <nav className="flex flex-row flex-wrap gap-1 md:flex-col">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => {
                  setTab(t.id);
                  setResult(null);
                  setResultUrl(null);
                  setJsonResult(null);
                  setError(null);
                }}
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition ${
                  tab === t.id
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border/50 text-muted-foreground hover:border-border hover:text-foreground'
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </nav>

        {/* Workspace */}
        <section className="space-y-4 rounded-2xl border border-border/50 bg-card p-6">
          {/* Upload area */}
          {tab !== 'batch' ? (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={onDrop}
              onClick={() => inputRef.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border/50 p-8 text-center transition hover:border-border hover:bg-muted/20"
            >
              <Upload className="h-6 w-6 text-muted-foreground" />
              <div className="text-sm">
                <span className="font-medium">{file ? file.name : 'Drop an image or click to upload'}</span>
              </div>
              {file && (
                <div className="text-xs text-muted-foreground">{formatBytes(file.size)}</div>
              )}
              <input
                ref={inputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
              />
            </div>
          ) : (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={onDrop}
              onClick={() => filesInputRef.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border/50 p-8 text-center transition hover:border-border hover:bg-muted/20"
            >
              <Upload className="h-6 w-6 text-muted-foreground" />
              <div className="text-sm font-medium">
                {files.length ? `${files.length} files selected` : 'Drop multiple images or click to upload'}
              </div>
              <input
                ref={filesInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => setFiles(Array.from(e.target.files || []))}
              />
            </div>
          )}

          {/* Per-tab controls */}
          {tab === 'enhance' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <label className="flex items-center gap-2">
                  Upscale
                  <select
                    className="rounded border border-border/50 bg-background px-2 py-1"
                    value={upscale}
                    onChange={(e) => setUpscale(e.target.value as any)}
                  >
                    <option value="1">1x</option>
                    <option value="2">2x</option>
                    <option value="3">3x</option>
                    <option value="4">4x</option>
                  </select>
                </label>
                <label className="flex items-center gap-1">
                  <input type="checkbox" checked={sharpen} onChange={(e) => setSharpen(e.target.checked)} /> Sharpen
                </label>
                <label className="flex items-center gap-1">
                  <input type="checkbox" checked={denoise} onChange={(e) => setDenoise(e.target.checked)} /> Denoise
                </label>
                <label className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={autoContrast}
                    onChange={(e) => setAutoContrast(e.target.checked)}
                  />{' '}
                  Auto contrast
                </label>
                <label className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={autoBrightness}
                    onChange={(e) => setAutoBrightness(e.target.checked)}
                  />{' '}
                  Auto brightness
                </label>
              </div>
              <ActionButton onClick={runEnhance} loading={loading} label="Enhance" />
            </div>
          )}

          {tab === 'compress' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <label className="flex flex-1 items-center gap-2">
                  Quality: {quality}
                  <input
                    type="range"
                    min={1}
                    max={100}
                    value={quality}
                    onChange={(e) => setQuality(Number(e.target.value))}
                    className="flex-1"
                  />
                </label>
                <label className="flex items-center gap-2">
                  Format
                  <select
                    className="rounded border border-border/50 bg-background px-2 py-1"
                    value={compressFormat}
                    onChange={(e) => setCompressFormat(e.target.value as any)}
                  >
                    <option value="jpeg">JPEG</option>
                    <option value="webp">WebP</option>
                    <option value="avif">AVIF</option>
                    <option value="png">PNG</option>
                  </select>
                </label>
              </div>
              <ActionButton onClick={runCompress} loading={loading} label="Compress" />
            </div>
          )}

          {tab === 'convert' && (
            <div className="space-y-3">
              <label className="flex items-center gap-2 text-sm">
                Target format
                <select
                  className="rounded border border-border/50 bg-background px-2 py-1"
                  value={convertFormat}
                  onChange={(e) => setConvertFormat(e.target.value as any)}
                >
                  <option value="png">PNG</option>
                  <option value="jpeg">JPEG</option>
                  <option value="webp">WebP</option>
                  <option value="avif">AVIF</option>
                  <option value="tiff">TIFF</option>
                  <option value="gif">GIF</option>
                </select>
              </label>
              <ActionButton onClick={runConvert} loading={loading} label="Convert" />
            </div>
          )}

          {tab === 'cutout' && (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                Removes the background with a local ONNX model. First run downloads ~80 MB of weights (cached).
              </p>
              <ActionButton onClick={runCutout} loading={loading} label="Remove background" />
            </div>
          )}

          {tab === 'smart-crop' && (
            <div className="space-y-3">
              <label className="flex items-center gap-2 text-sm">
                Preset
                <select
                  className="rounded border border-border/50 bg-background px-2 py-1"
                  value={preset}
                  onChange={(e) => setPreset(e.target.value)}
                >
                  {PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>
              <ActionButton onClick={runSmartCrop} loading={loading} label="Crop" />
            </div>
          )}

          {tab === 'favicon' && (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                Generates favicon.ico, apple-touch-icon, android-chrome icons and a web manifest in a zip.
              </p>
              <ActionButton onClick={runFavicon} loading={loading} label="Generate favicon pack" />
            </div>
          )}

          {tab === 'palette' && (
            <div className="space-y-3">
              <ActionButton onClick={runPalette} loading={loading} label="Extract palette" />
              {jsonResult?.colors && (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    {jsonResult.colors.map((c: any, i: number) => (
                      <div
                        key={i}
                        className="flex items-center gap-2 rounded-lg border border-border/50 bg-background p-2 text-xs"
                      >
                        <div
                          className="h-8 w-8 rounded"
                          style={{ backgroundColor: c.hex }}
                        />
                        <div>
                          <div className="font-mono font-semibold">{c.hex}</div>
                          <div className="text-muted-foreground">{c.rgb}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <pre className="overflow-auto rounded-lg bg-muted/30 p-3 text-xs">
                    {jsonResult.cssVariables}
                  </pre>
                </div>
              )}
            </div>
          )}

          {tab === 'exif' && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <ActionButton onClick={runExif} loading={loading} label="Read EXIF" />
                <ActionButton onClick={runStripExif} loading={loading} label="Strip EXIF" variant="outline" />
              </div>
              {jsonResult?.metadata && (
                <pre className="max-h-80 overflow-auto rounded-lg bg-muted/30 p-3 text-xs">
                  {JSON.stringify(jsonResult.metadata, null, 2)}
                </pre>
              )}
            </div>
          )}

          {tab === 'batch' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <label className="flex items-center gap-2">
                  Operation
                  <select
                    className="rounded border border-border/50 bg-background px-2 py-1"
                    value={batchOp}
                    onChange={(e) => setBatchOp(e.target.value as any)}
                  >
                    <option value="compress">Compress</option>
                    <option value="convert">Convert</option>
                    <option value="enhance">Enhance</option>
                    <option value="strip-exif">Strip EXIF</option>
                  </select>
                </label>
                {(batchOp === 'compress' || batchOp === 'convert') && (
                  <>
                    <label className="flex items-center gap-2">
                      Quality {quality}
                      <input
                        type="range"
                        min={1}
                        max={100}
                        value={quality}
                        onChange={(e) => setQuality(Number(e.target.value))}
                      />
                    </label>
                    <label className="flex items-center gap-2">
                      Format
                      <select
                        className="rounded border border-border/50 bg-background px-2 py-1"
                        value={compressFormat}
                        onChange={(e) => setCompressFormat(e.target.value as any)}
                      >
                        <option value="jpeg">JPEG</option>
                        <option value="webp">WebP</option>
                        <option value="avif">AVIF</option>
                        <option value="png">PNG</option>
                      </select>
                    </label>
                  </>
                )}
              </div>
              <ActionButton onClick={runBatch} loading={loading} label={`Run batch (${files.length})`} />
            </div>
          )}

          {tab === 'base64' && (
            <div className="space-y-3">
              <ActionButton onClick={runToDataUrl} loading={loading} label="Convert to data URL" />
              {jsonResult?.dataUrl && (
                <div className="space-y-2">
                  <textarea
                    readOnly
                    value={jsonResult.dataUrl}
                    className="h-40 w-full rounded border border-border/50 bg-background p-2 font-mono text-xs"
                  />
                  <button
                    onClick={() => navigator.clipboard.writeText(jsonResult.dataUrl)}
                    className="rounded border border-border/50 px-3 py-1 text-xs hover:bg-muted"
                  >
                    Copy
                  </button>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-400">
              {error}
            </div>
          )}

          {/* Before / after preview */}
          {isBinaryTab && (previewUrl || resultUrl) && (
            <div className="grid gap-4 sm:grid-cols-2">
              {previewUrl && (
                <div className="space-y-1">
                  <div className="text-xs text-muted-foreground">Before</div>
                  <img
                    src={previewUrl}
                    alt="before"
                    className="max-h-80 w-full rounded-lg border border-border/50 object-contain"
                  />
                </div>
              )}
              {resultUrl && (
                <div className="space-y-1">
                  <div className="text-xs text-muted-foreground">After</div>
                  {result?.mimeType.startsWith('image/') ? (
                    <img
                      src={resultUrl}
                      alt="after"
                      className="max-h-80 w-full rounded-lg border border-border/50 object-contain"
                    />
                  ) : (
                    <div className="rounded-lg border border-border/50 bg-muted/20 p-4 text-xs text-muted-foreground">
                      {result?.filename} ({result?.mimeType})
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {result?.meta && (
            <pre className="overflow-auto rounded-lg bg-muted/30 p-3 text-xs">
              {JSON.stringify(result.meta, null, 2)}
            </pre>
          )}

          {result && (
            <button
              onClick={downloadResult}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              <Download className="h-4 w-4" />
              Download {result.filename}
            </button>
          )}
        </section>
      </div>
    </div>
  );
}

function ActionButton({
  onClick,
  loading,
  label,
  variant = 'primary',
}: {
  onClick: () => void;
  loading: boolean;
  label: string;
  variant?: 'primary' | 'outline';
}) {
  const base =
    'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition disabled:opacity-50';
  const cls =
    variant === 'primary'
      ? `${base} bg-primary text-primary-foreground hover:bg-primary/90`
      : `${base} border border-border/50 hover:bg-muted`;
  return (
    <button onClick={onClick} disabled={loading} className={cls}>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
      {label}
    </button>
  );
}
