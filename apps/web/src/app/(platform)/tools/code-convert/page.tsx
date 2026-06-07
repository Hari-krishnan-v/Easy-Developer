'use client';

import { useState } from 'react';
import { aiClient } from '@/lib/api-client';

const languages = ['typescript', 'javascript', 'python', 'java', 'go', 'rust', 'c#', 'php', 'ruby', 'swift'];

export default function CodeConvertPage() {
  const [code, setCode] = useState('');
  const [fromLang, setFromLang] = useState('javascript');
  const [toLang, setToLang] = useState('python');
  const [result, setResult] = useState('');
  const [loading, setLoading] = useState(false);

  const handleConvert = async () => {
    setLoading(true);
    try {
      const res = await aiClient.post('/tools/code-convert', {
        code,
        fromLanguage: fromLang,
        toLanguage: toLang,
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
      <h1 className="text-2xl font-bold">Code Converter</h1>

      <div className="flex gap-4">
        <select value={fromLang} onChange={(e) => setFromLang(e.target.value)} className="rounded-lg border border-input bg-background px-3 py-2 text-sm">
          {languages.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
        <span className="flex items-center text-muted-foreground">&rarr;</span>
        <select value={toLang} onChange={(e) => setToLang(e.target.value)} className="rounded-lg border border-input bg-background px-3 py-2 text-sm">
          {languages.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
        <button
          onClick={handleConvert}
          disabled={loading || !code}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {loading ? 'Converting...' : 'Convert'}
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <textarea
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Paste source code here..."
          className="h-96 w-full rounded-lg border border-input bg-background p-4 font-mono text-sm outline-none focus:ring-2 focus:ring-ring"
        />
        <pre className="h-96 overflow-auto rounded-lg border border-border bg-secondary/30 p-4 font-mono text-sm">
          {result || 'Converted code will appear here...'}
        </pre>
      </div>
    </div>
  );
}
