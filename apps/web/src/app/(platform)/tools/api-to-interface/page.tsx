'use client';

import { useState } from 'react';
import { aiClient } from '@/lib/api-client';

export default function ApiToInterfacePage() {
  const [jsonInput, setJsonInput] = useState('');
  const [language, setLanguage] = useState('typescript');
  const [rootName, setRootName] = useState('Root');
  const [result, setResult] = useState('');
  const [loading, setLoading] = useState(false);

  const handleConvert = async () => {
    setLoading(true);
    try {
      const res = await aiClient.post('/tools/api-to-interface', {
        jsonInput,
        language,
        rootName,
      });
      const d = res.data.data ?? res.data;
      setResult(d.code || d.result || JSON.stringify(d, null, 2));
    } catch (err) {
      setResult(`Error: ${(err as Error).message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <h1 className="text-2xl font-bold">API to Interface</h1>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="flex gap-4">
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="rounded-lg border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="typescript">TypeScript</option>
              <option value="python">Python</option>
              <option value="java">Java</option>
              <option value="go">Go</option>
            </select>
            <input
              value={rootName}
              onChange={(e) => setRootName(e.target.value)}
              placeholder="Root type name"
              className="rounded-lg border border-input bg-background px-3 py-2 text-sm"
            />
          </div>
          <textarea
            value={jsonInput}
            onChange={(e) => setJsonInput(e.target.value)}
            placeholder="Paste JSON here..."
            className="h-96 w-full rounded-lg border border-input bg-background p-4 font-mono text-sm outline-none focus:ring-2 focus:ring-ring"
          />
          <button
            onClick={handleConvert}
            disabled={loading || !jsonInput}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {loading ? 'Converting...' : 'Convert'}
          </button>
        </div>

        <div>
          <pre className="h-[calc(100%-2rem)] overflow-auto rounded-lg border border-border bg-secondary/30 p-4 font-mono text-sm">
            {result || 'Output will appear here...'}
          </pre>
        </div>
      </div>
    </div>
  );
}
