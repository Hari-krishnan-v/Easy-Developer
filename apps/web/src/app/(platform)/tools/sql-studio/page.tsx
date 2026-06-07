'use client';

import { useEffect, useRef, useState } from 'react';
import { aiClient } from '@/lib/api-client';
import {
  Database,
  Wand2,
  AlignLeft,
  Gauge,
  GitCompare,
  Play,
  Network,
  Code2,
  Loader2,
  AlertTriangle,
} from 'lucide-react';

type Tab =
  | 'nl-to-sql'
  | 'format'
  | 'explain'
  | 'diagram'
  | 'migration'
  | 'run'
  | 'to-code';

type Dialect = 'postgres' | 'mysql' | 'sqlite' | 'mssql';

const TABS: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'nl-to-sql', label: 'NL → SQL', icon: Wand2 },
  { id: 'format', label: 'Format', icon: AlignLeft },
  { id: 'explain', label: 'EXPLAIN', icon: Gauge },
  { id: 'diagram', label: 'Schema Diagram', icon: Network },
  { id: 'migration', label: 'Migration Diff', icon: GitCompare },
  { id: 'run', label: 'Run Query', icon: Play },
  { id: 'to-code', label: 'To Code', icon: Code2 },
];

const DIALECTS: { id: Dialect; label: string }[] = [
  { id: 'postgres', label: 'PostgreSQL' },
  { id: 'mysql', label: 'MySQL' },
  { id: 'sqlite', label: 'SQLite' },
  { id: 'mssql', label: 'SQL Server' },
];

export default function SqlStudioPage() {
  const [tab, setTab] = useState<Tab>('nl-to-sql');
  const [dialect, setDialect] = useState<Dialect>('postgres');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // NL → SQL
  const [nlPrompt, setNlPrompt] = useState('');
  const [nlSchema, setNlSchema] = useState('');
  const [nlResult, setNlResult] = useState<{ sql: string; explanation: string; warnings: string[] } | null>(null);

  // Format
  const [formatInput, setFormatInput] = useState('');
  const [formatOutput, setFormatOutput] = useState('');
  const [keywordCase, setKeywordCase] = useState<'upper' | 'lower' | 'preserve'>('upper');
  const [indent, setIndent] = useState(2);

  // Explain
  const [explainPlan, setExplainPlan] = useState('');
  const [explainSchema, setExplainSchema] = useState('');
  const [explainResult, setExplainResult] = useState<any>(null);

  // Diagram
  const [diagramSchema, setDiagramSchema] = useState('');
  const [diagramKind, setDiagramKind] = useState<'sql' | 'prisma'>('sql');
  const [diagramResult, setDiagramResult] = useState<{ mermaid: string; tables: any[] } | null>(null);

  // Migration
  const [oldSchema, setOldSchema] = useState('');
  const [newSchema, setNewSchema] = useState('');
  const [migrationResult, setMigrationResult] = useState<{ migration: string; summary: string[] } | null>(null);

  // Run
  const [connectionUrl, setConnectionUrl] = useState('');
  const [runSql, setRunSql] = useState('');
  const [rowLimit, setRowLimit] = useState(500);
  const [timeoutMs, setTimeoutMs] = useState(10000);
  const [runResult, setRunResult] = useState<{
    columns: string[];
    rows: unknown[][];
    rowCount: number;
    durationMs: number;
    truncated: boolean;
  } | null>(null);

  // To code
  const [codeSql, setCodeSql] = useState('');
  const [codeTarget, setCodeTarget] = useState<'prisma' | 'drizzle' | 'sqlalchemy' | 'sqlx'>('prisma');
  const [codeResult, setCodeResult] = useState<{ code: string } | null>(null);

  const unwrap = (res: any) => res.data?.data ?? res.data;

  const post = async (endpoint: string, body: unknown) => {
    setLoading(true);
    setError(null);
    try {
      const res = await aiClient.post(`/tools/sql-studio/${endpoint}`, body);
      return unwrap(res);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Request failed');
      return null;
    } finally {
      setLoading(false);
    }
  };

  const runNlToSql = async () => {
    const r = await post('nl-to-sql', { prompt: nlPrompt, dialect, schema: nlSchema || undefined });
    if (r) setNlResult(r);
  };
  const runFormat = async () => {
    const r = await post('format', { sql: formatInput, dialect, keywordCase, indent });
    if (r) setFormatOutput(r.sql);
  };
  const runExplain = async () => {
    const r = await post('explain', { plan: explainPlan, dialect, schema: explainSchema || undefined });
    if (r) setExplainResult(r);
  };
  const runDiagram = async () => {
    const r = await post('schema-to-diagram', { schema: diagramSchema, kind: diagramKind });
    if (r) setDiagramResult(r);
  };
  const runMigration = async () => {
    const r = await post('migration-diff', { oldSchema, newSchema, dialect });
    if (r) setMigrationResult(r);
  };
  const runRunQuery = async () => {
    const r = await post('run-query', {
      connectionUrl,
      dialect,
      sql: runSql,
      rowLimit,
      timeoutMs,
    });
    if (r) setRunResult(r);
  };
  const runToCode = async () => {
    const r = await post('to-code', { sql: codeSql, target: codeTarget });
    if (r) setCodeResult(r);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex items-center gap-2">
        <Database className="h-5 w-5 text-amber-400" />
        <h1 className="text-2xl font-bold tracking-tight">SQL Studio</h1>
      </div>
      <p className="text-sm text-muted-foreground">
        Natural-language to SQL, formatter, EXPLAIN analyzer, schema → ER diagram, migration diff, a safe read-only query runner, and ORM code generation. Fully self-hosted.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <label className="text-sm text-muted-foreground">Dialect:</label>
        <select
          value={dialect}
          onChange={(e) => setDialect(e.target.value as Dialect)}
          className="rounded border border-border/50 bg-background px-2 py-1 text-sm"
        >
          {DIALECTS.map((d) => (
            <option key={d.id} value={d.id}>
              {d.label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-6 md:grid-cols-[220px_1fr]">
        <nav className="flex flex-row flex-wrap gap-1 md:flex-col">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => {
                  setTab(t.id);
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

        <section className="space-y-4 rounded-2xl border border-border/50 bg-card p-6">
          {tab === 'nl-to-sql' && (
            <div className="space-y-3">
              <Field label="Your question">
                <textarea
                  value={nlPrompt}
                  onChange={(e) => setNlPrompt(e.target.value)}
                  rows={3}
                  placeholder="e.g. top 5 customers by total spend last month"
                  className="w-full rounded border border-border/50 bg-background p-2 font-mono text-xs"
                />
              </Field>
              <Field label="Schema (optional)">
                <textarea
                  value={nlSchema}
                  onChange={(e) => setNlSchema(e.target.value)}
                  rows={6}
                  placeholder="CREATE TABLE customers (...); CREATE TABLE orders (...);"
                  className="w-full rounded border border-border/50 bg-background p-2 font-mono text-xs"
                />
              </Field>
              <ActionButton onClick={runNlToSql} loading={loading} label="Generate SQL" />
              {nlResult && (
                <div className="space-y-2">
                  <CodeBlock code={nlResult.sql} />
                  {nlResult.explanation && (
                    <p className="text-sm text-muted-foreground">{nlResult.explanation}</p>
                  )}
                  {nlResult.warnings?.length > 0 && (
                    <ul className="text-xs text-amber-400">
                      {nlResult.warnings.map((w, i) => <li key={i}>⚠ {w}</li>)}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}

          {tab === 'format' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-3 text-sm">
                <label className="flex items-center gap-2">
                  Case
                  <select
                    value={keywordCase}
                    onChange={(e) => setKeywordCase(e.target.value as any)}
                    className="rounded border border-border/50 bg-background px-2 py-1"
                  >
                    <option value="upper">UPPER</option>
                    <option value="lower">lower</option>
                    <option value="preserve">preserve</option>
                  </select>
                </label>
                <label className="flex items-center gap-2">
                  Indent
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={indent}
                    onChange={(e) => setIndent(Number(e.target.value))}
                    className="w-14 rounded border border-border/50 bg-background px-2 py-1"
                  />
                </label>
              </div>
              <Field label="Input SQL">
                <textarea
                  value={formatInput}
                  onChange={(e) => setFormatInput(e.target.value)}
                  rows={8}
                  className="w-full rounded border border-border/50 bg-background p-2 font-mono text-xs"
                />
              </Field>
              <ActionButton onClick={runFormat} loading={loading} label="Format" />
              {formatOutput && <CodeBlock code={formatOutput} />}
            </div>
          )}

          {tab === 'explain' && (
            <div className="space-y-3">
              <Field label="EXPLAIN / EXPLAIN ANALYZE output">
                <textarea
                  value={explainPlan}
                  onChange={(e) => setExplainPlan(e.target.value)}
                  rows={10}
                  className="w-full rounded border border-border/50 bg-background p-2 font-mono text-xs"
                />
              </Field>
              <Field label="Schema (optional)">
                <textarea
                  value={explainSchema}
                  onChange={(e) => setExplainSchema(e.target.value)}
                  rows={4}
                  className="w-full rounded border border-border/50 bg-background p-2 font-mono text-xs"
                />
              </Field>
              <ActionButton onClick={runExplain} loading={loading} label="Analyze plan" />
              {explainResult && (
                <div className="space-y-3">
                  {explainResult.issues?.length > 0 && (
                    <div>
                      <h3 className="mb-1 text-sm font-semibold">Issues</h3>
                      <ul className="space-y-1 text-sm">
                        {explainResult.issues.map((i: any, idx: number) => (
                          <li key={idx} className="rounded border border-border/50 p-2">
                            <span className={`mr-2 rounded px-1.5 py-0.5 text-xs ${
                              i.severity === 'high' ? 'bg-red-500/20 text-red-400'
                                : i.severity === 'medium' ? 'bg-amber-500/20 text-amber-400'
                                : 'bg-blue-500/20 text-blue-400'
                            }`}>
                              {i.severity}
                            </span>
                            <strong>{i.title}</strong>
                            <div className="text-xs text-muted-foreground">{i.detail}</div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {explainResult.suggestions?.length > 0 && (
                    <div>
                      <h3 className="mb-1 text-sm font-semibold">Suggestions</h3>
                      <ul className="space-y-2 text-sm">
                        {explainResult.suggestions.map((s: any, idx: number) => (
                          <li key={idx} className="rounded border border-border/50 p-2">
                            <div>{s.text}</div>
                            {s.sql && <pre className="mt-1 overflow-auto rounded bg-muted/30 p-2 text-xs">{s.sql}</pre>}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {tab === 'diagram' && (
            <div className="space-y-3">
              <label className="flex items-center gap-2 text-sm">
                Input kind
                <select
                  value={diagramKind}
                  onChange={(e) => setDiagramKind(e.target.value as any)}
                  className="rounded border border-border/50 bg-background px-2 py-1"
                >
                  <option value="sql">SQL DDL</option>
                  <option value="prisma">Prisma schema</option>
                </select>
              </label>
              <Field label="Schema">
                <textarea
                  value={diagramSchema}
                  onChange={(e) => setDiagramSchema(e.target.value)}
                  rows={10}
                  className="w-full rounded border border-border/50 bg-background p-2 font-mono text-xs"
                />
              </Field>
              <ActionButton onClick={runDiagram} loading={loading} label="Generate diagram" />
              {diagramResult && <MermaidBlock source={diagramResult.mermaid} />}
            </div>
          )}

          {tab === 'migration' && (
            <div className="space-y-3">
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="Old schema">
                  <textarea
                    value={oldSchema}
                    onChange={(e) => setOldSchema(e.target.value)}
                    rows={10}
                    className="w-full rounded border border-border/50 bg-background p-2 font-mono text-xs"
                  />
                </Field>
                <Field label="New schema">
                  <textarea
                    value={newSchema}
                    onChange={(e) => setNewSchema(e.target.value)}
                    rows={10}
                    className="w-full rounded border border-border/50 bg-background p-2 font-mono text-xs"
                  />
                </Field>
              </div>
              <ActionButton onClick={runMigration} loading={loading} label="Generate migration" />
              {migrationResult && (
                <div className="space-y-2">
                  {migrationResult.summary.length > 0 && (
                    <ul className="text-xs text-muted-foreground">
                      {migrationResult.summary.map((s, i) => <li key={i}>• {s}</li>)}
                    </ul>
                  )}
                  <CodeBlock code={migrationResult.migration} />
                </div>
              )}
            </div>
          )}

          {tab === 'run' && (
            <div className="space-y-3">
              <div className="flex items-start gap-2 rounded border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-400">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  Connection URL is stored in memory only and never persisted. Queries are wrapped in a read-only transaction; only <code>SELECT</code> is allowed.
                </div>
              </div>
              <Field label="Connection URL">
                <input
                  type="password"
                  value={connectionUrl}
                  onChange={(e) => setConnectionUrl(e.target.value)}
                  placeholder="postgres://user:pass@host:5432/db  |  /path/to/db.sqlite"
                  className="w-full rounded border border-border/50 bg-background p-2 font-mono text-xs"
                />
              </Field>
              <div className="flex flex-wrap gap-3 text-sm">
                <label className="flex items-center gap-2">
                  Row limit
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={rowLimit}
                    onChange={(e) => setRowLimit(Number(e.target.value))}
                    className="w-24 rounded border border-border/50 bg-background px-2 py-1"
                  />
                </label>
                <label className="flex items-center gap-2">
                  Timeout (ms)
                  <input
                    type="number"
                    min={100}
                    max={60000}
                    value={timeoutMs}
                    onChange={(e) => setTimeoutMs(Number(e.target.value))}
                    className="w-28 rounded border border-border/50 bg-background px-2 py-1"
                  />
                </label>
              </div>
              <Field label="SELECT query">
                <textarea
                  value={runSql}
                  onChange={(e) => setRunSql(e.target.value)}
                  rows={6}
                  placeholder="SELECT * FROM users LIMIT 10"
                  className="w-full rounded border border-border/50 bg-background p-2 font-mono text-xs"
                />
              </Field>
              <ActionButton onClick={runRunQuery} loading={loading} label="Run query" />
              {runResult && <ResultTable result={runResult} />}
            </div>
          )}

          {tab === 'to-code' && (
            <div className="space-y-3">
              <label className="flex items-center gap-2 text-sm">
                Target
                <select
                  value={codeTarget}
                  onChange={(e) => setCodeTarget(e.target.value as any)}
                  className="rounded border border-border/50 bg-background px-2 py-1"
                >
                  <option value="prisma">Prisma (TypeScript)</option>
                  <option value="drizzle">Drizzle (TypeScript)</option>
                  <option value="sqlalchemy">SQLAlchemy (Python)</option>
                  <option value="sqlx">Go sqlx</option>
                </select>
              </label>
              <Field label="SQL DDL">
                <textarea
                  value={codeSql}
                  onChange={(e) => setCodeSql(e.target.value)}
                  rows={10}
                  className="w-full rounded border border-border/50 bg-background p-2 font-mono text-xs"
                />
              </Field>
              <ActionButton onClick={runToCode} loading={loading} label="Generate code" />
              {codeResult && <CodeBlock code={codeResult.code} />}
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-400">
              {error}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="text-xs uppercase tracking-wide text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}

function ActionButton({ onClick, loading, label }: { onClick: () => void; loading: boolean; label: string }) {
  return (
    <button
      onClick={onClick}
      disabled={loading}
      className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
      {label}
    </button>
  );
}

function CodeBlock({ code }: { code: string }) {
  return (
    <pre className="max-h-96 overflow-auto rounded-lg border border-border/50 bg-muted/30 p-3 font-mono text-xs">
      {code}
    </pre>
  );
}

function ResultTable({ result }: {
  result: { columns: string[]; rows: unknown[][]; rowCount: number; durationMs: number; truncated: boolean };
}) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
        <span>{result.rowCount} rows</span>
        <span>{result.durationMs} ms</span>
        {result.truncated && (
          <span className="rounded bg-amber-500/20 px-2 py-0.5 text-amber-400">
            truncated to row limit
          </span>
        )}
      </div>
      <div className="max-h-96 overflow-auto rounded-lg border border-border/50">
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-muted/60 backdrop-blur">
            <tr>
              {result.columns.map((c) => (
                <th key={c} className="border-b border-border/50 px-2 py-1 text-left font-semibold">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {result.rows.map((row, i) => (
              <tr key={i} className="border-b border-border/30">
                {row.map((cell, j) => (
                  <td key={j} className="px-2 py-1 font-mono">
                    {cell === null ? <span className="text-muted-foreground">NULL</span> : String(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function MermaidBlock({ source }: { source: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ok' | 'error'>('loading');
  const [errMsg, setErrMsg] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    setErrMsg('');
    (async () => {
      try {
        // @ts-ignore — optional runtime dependency
        const mod: any = await import('mermaid');
        const mermaid = mod.default ?? mod;
        if (!mermaid || typeof mermaid.render !== 'function') {
          throw new Error('mermaid module loaded but has no render()');
        }
        mermaid.initialize({
          startOnLoad: false,
          theme: 'dark',
          securityLevel: 'loose',
          maxTextSize: 500000,
          maxEdges: 2000,
          er: { useMaxWidth: true },
        });
        const id = `mermaid-${Math.random().toString(36).slice(2, 9)}`;
        const { svg } = await mermaid.render(id, source);
        if (cancelled) return;
        if (ref.current) {
          ref.current.innerHTML = svg;
          setStatus('ok');
        }
      } catch (err: any) {
        if (cancelled) return;
        // eslint-disable-next-line no-console
        console.error('[mermaid] render failed:', err);
        setErrMsg(err?.message || String(err));
        setStatus('error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [source]);

  return (
    <div className="space-y-2">
      {status === 'ok' && (
        <div ref={ref} className="overflow-auto rounded-lg border border-border/50 bg-background p-3" />
      )}
      {status === 'loading' && (
        <div className="text-xs text-muted-foreground">Rendering diagram…</div>
      )}
      {status === 'error' && (
        <div className="rounded border border-amber-500/40 bg-amber-500/10 p-2 text-xs text-amber-400">
          Mermaid failed to render: <code>{errMsg}</code>
        </div>
      )}
      <details>
        <summary className="cursor-pointer text-xs text-muted-foreground">Mermaid source</summary>
        <CodeBlock code={source} />
      </details>
    </div>
  );
}
