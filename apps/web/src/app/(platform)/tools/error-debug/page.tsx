'use client';

import { useState } from 'react';
import { aiClient } from '@/lib/api-client';

export default function ErrorDebugPage() {
  const [error, setError] = useState('');
  const [stackTrace, setStackTrace] = useState('');
  const [code, setCode] = useState('');
  const [language, setLanguage] = useState('typescript');
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const handleDebug = async () => {
    setLoading(true);
    try {
      const res = await aiClient.post('/tools/error-debug', {
        error,
        stackTrace: stackTrace || undefined,
        code: code || undefined,
        language,
      });
      setResult(res.data.data ?? res.data);
    } catch (err) {
      setResult({ rootCause: `Error: ${(err as Error).message}` });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-2xl font-bold">Error Debugger</h1>

      <div className="space-y-4">
        <div className="space-y-2">
          <label className="text-sm font-medium">Error Message *</label>
          <textarea
            value={error}
            onChange={(e) => setError(e.target.value)}
            placeholder="Paste the error message..."
            className="h-24 w-full rounded-lg border border-input bg-background p-4 font-mono text-sm outline-none focus:ring-2 focus:ring-ring"
            required
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Stack Trace (optional)</label>
          <textarea
            value={stackTrace}
            onChange={(e) => setStackTrace(e.target.value)}
            placeholder="Paste the stack trace..."
            className="h-24 w-full rounded-lg border border-input bg-background p-4 font-mono text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Related Code (optional)</label>
          <div className="flex gap-2">
            <select value={language} onChange={(e) => setLanguage(e.target.value)} className="rounded-lg border border-input bg-background px-3 py-2 text-sm">
              {['typescript', 'javascript', 'python', 'java', 'go', 'rust'].map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Paste the related code..."
            className="h-32 w-full rounded-lg border border-input bg-background p-4 font-mono text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <button
          onClick={handleDebug}
          disabled={loading || !error}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {loading ? 'Analyzing...' : 'Debug Error'}
        </button>
      </div>

      {result && (
        <div className="space-y-4 rounded-lg border border-border p-6">
          <div>
            <h3 className="font-medium text-destructive">Root Cause</h3>
            <p className="mt-1 text-sm">{result.rootCause}</p>
          </div>
          {result.explanation && (
            <div>
              <h3 className="font-medium">Explanation</h3>
              <p className="mt-1 text-sm text-muted-foreground">{result.explanation}</p>
            </div>
          )}
          {result.fix && (
            <div>
              <h3 className="font-medium text-green-500">Fix</h3>
              <p className="mt-1 text-sm">{result.fix}</p>
            </div>
          )}
          {result.fixedCode && (
            <div>
              <h3 className="font-medium">Fixed Code</h3>
              <pre className="mt-1 overflow-auto rounded-lg bg-secondary/30 p-4 font-mono text-sm">{result.fixedCode}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
