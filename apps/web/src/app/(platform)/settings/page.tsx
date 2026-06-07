'use client';

import { useState, useEffect } from 'react';
import { aiClient } from '@/lib/api-client';
import { Settings, Cpu, HardDrive, CheckCircle2, AlertCircle, Terminal } from 'lucide-react';

export default function SettingsPage() {
  const [models, setModels] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    aiClient.get('/llm/models')
      .then((res) => setModels(res.data.data || []))
      .catch(() => setModels([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Settings className="h-5 w-5 text-primary" />
          <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        </div>
        <p className="text-sm text-muted-foreground">Manage your AI models and platform configuration.</p>
      </div>

      {/* Models section */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-muted-foreground" />
          <h2 className="font-semibold">Available Models</h2>
        </div>

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="skeleton h-20 w-full" />
            ))}
          </div>
        ) : models.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border/50 p-8">
            <div className="flex flex-col items-center gap-4 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/10">
                <AlertCircle className="h-7 w-7 text-amber-400" />
              </div>
              <div>
                <p className="font-medium">No models found</p>
                <p className="mt-1 text-sm text-muted-foreground">Make sure Ollama is running and has models pulled.</p>
              </div>
              <div className="mt-2 rounded-xl bg-card border border-border/50 p-4 text-left w-full max-w-md">
                <div className="flex items-center gap-2 mb-2 text-xs font-medium text-muted-foreground">
                  <Terminal className="h-3.5 w-3.5" />
                  Quick Setup
                </div>
                <pre className="rounded-lg bg-background p-3 text-xs text-emerald-400 font-mono whitespace-pre overflow-x-auto">
{`curl -fsSL https://ollama.com/install.sh | sh
ollama pull deepseek-coder-v2-lite-instruct`}
                </pre>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {models.map((model: any) => (
              <div
                key={model.name}
                className="flex items-center gap-4 rounded-xl border border-border/50 bg-card p-4 transition-all hover:border-border"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
                  <Cpu className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium">{model.name}</div>
                  <div className="mt-0.5 flex items-center gap-3 text-xs text-muted-foreground">
                    {model.parameterCount && <span>{model.parameterCount} params</span>}
                    {model.quantization && (
                      <>
                        <span className="h-1 w-1 rounded-full bg-border" />
                        <span>{model.quantization}</span>
                      </>
                    )}
                    {model.size && (
                      <>
                        <span className="h-1 w-1 rounded-full bg-border" />
                        <span className="flex items-center gap-1">
                          <HardDrive className="h-3 w-3" />
                          {(model.size / 1e9).toFixed(1)} GB
                        </span>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                  Available
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
