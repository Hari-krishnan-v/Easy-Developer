'use client';

import { useState } from 'react';
import { aiClient } from '@/lib/api-client';

const languages = ['typescript', 'javascript', 'python', 'java', 'go', 'rust', 'c#', 'php', 'ruby'];

export default function SnippetPage() {
  const [description, setDescription] = useState('');
  const [language, setLanguage] = useState('typescript');
  const [framework, setFramework] = useState('');
  const [result, setResult] = useState<{ code: string; explanation: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const handleGenerate = async () => {
    setLoading(true);
    try {
      const res = await aiClient.post('/tools/snippet-generate', {
        description,
        language,
        framework: framework || undefined,
      });
      const d = res.data.data ?? res.data;
      setResult({ code: d.code, explanation: d.explanation });
    } catch (err) {
      setResult({ code: `Error: ${(err as Error).message}`, explanation: '' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-2xl font-bold">Snippet Generator</h1>

      <div className="space-y-4">
        <div className="space-y-2">
          <label className="text-sm font-medium">Description *</label>
          <textarea
            value={description}
            onChange={(e) => setDescription((e.target as any).value)}
            placeholder="Describe what the code should do..."
            className="h-24 w-full rounded-lg border border-input bg-background p-4 text-sm outline-none focus:ring-2 focus:ring-ring"
            required
          />
        </div>

        <div className="flex gap-4">
          <select
            value={language}
            onChange={(e) => setLanguage((e.target as any).value)}
            className="rounded-lg border border-input bg-background px-3 py-2 text-sm"
          >
            {languages.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
          <input
            value={framework}
            onChange={(e) => setFramework((e.target as any).value)}
            placeholder="Framework (optional, e.g. React, Express)"
            className="flex-1 rounded-lg border border-input bg-background px-3 py-2 text-sm"
          />
          <button
            onClick={handleGenerate}
            disabled={loading || !description}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {loading ? 'Generating...' : 'Generate'}
          </button>
        </div>
      </div>

      {result && (
        <div className="space-y-4">
          <pre className="overflow-auto rounded-lg border border-border bg-secondary/30 p-4 font-mono text-sm">
            {result.code || 'No code generated'}
          </pre>
          {result.explanation && (
            <div className="rounded-lg border border-border p-4">
              <h3 className="font-medium">Explanation</h3>
              <p className="mt-1 text-sm text-muted-foreground">{result.explanation}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
