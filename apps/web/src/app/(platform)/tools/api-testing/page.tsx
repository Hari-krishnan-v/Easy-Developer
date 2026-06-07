'use client';

import { useState, useCallback } from 'react';
import {
  Zap,
  Send,
  Gauge,
  Shield,
  Activity,
  Plus,
  Trash2,
  Copy,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Info,
  ChevronDown,
  ChevronRight,
  Loader2,
} from 'lucide-react';
import {
  useApiTesting,
  type ApiTestResponse,
  type RateLimitResult,
  type LoadTestResult,
  type SecurityResult,
} from '@/hooks/use-api-testing';

type Tab = 'request' | 'rate-limit' | 'load-test' | 'security';

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'] as const;

const METHOD_COLORS: Record<string, string> = {
  GET: 'text-green-400 bg-green-500/10',
  POST: 'text-yellow-400 bg-yellow-500/10',
  PUT: 'text-blue-400 bg-blue-500/10',
  PATCH: 'text-orange-400 bg-orange-500/10',
  DELETE: 'text-red-400 bg-red-500/10',
  HEAD: 'text-purple-400 bg-purple-500/10',
  OPTIONS: 'text-gray-400 bg-gray-500/10',
};

// ─── Header Row Component ──────────────────────────────────────
function HeaderRow({
  pair,
  onChange,
  onRemove,
}: {
  pair: { key: string; value: string };
  onChange: (key: string, value: string) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex gap-2">
      <input
        value={pair.key}
        onChange={(e) => onChange(e.target.value, pair.value)}
        placeholder="Header name"
        className="flex-1 rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
      />
      <input
        value={pair.value}
        onChange={(e) => onChange(pair.key, e.target.value)}
        placeholder="Value"
        className="flex-1 rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
      />
      <button onClick={onRemove} className="rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}

// ─── Status Badge ──────────────────────────────────────────────
function StatusBadge({ status }: { status: number }) {
  const color =
    status === 0
      ? 'text-gray-400 bg-gray-500/10'
      : status < 300
        ? 'text-green-400 bg-green-500/10'
        : status < 400
          ? 'text-yellow-400 bg-yellow-500/10'
          : status < 500
            ? 'text-orange-400 bg-orange-500/10'
            : 'text-red-400 bg-red-500/10';

  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${color}`}>
      {status === 0 ? 'ERR' : status}
    </span>
  );
}

// ─── Check Status Icon ─────────────────────────────────────────
function CheckIcon({ status }: { status: 'pass' | 'fail' | 'warn' | 'info' }) {
  switch (status) {
    case 'pass':
      return <CheckCircle2 className="h-4 w-4 text-green-400" />;
    case 'fail':
      return <XCircle className="h-4 w-4 text-red-400" />;
    case 'warn':
      return <AlertTriangle className="h-4 w-4 text-yellow-400" />;
    case 'info':
      return <Info className="h-4 w-4 text-blue-400" />;
  }
}

export default function ApiTestingPage() {
  const [activeTab, setActiveTab] = useState<Tab>('request');

  // ── Shared request state ──
  const [method, setMethod] = useState<string>('GET');
  const [url, setUrl] = useState('');
  const [headers, setHeaders] = useState<{ key: string; value: string }[]>([]);
  const [body, setBody] = useState('');
  const [showBody, setShowBody] = useState(false);

  // ── Request tab state ──
  const [response, setResponse] = useState<ApiTestResponse | null>(null);
  const [responseTab, setResponseTab] = useState<'body' | 'headers'>('body');

  // ── Rate limit tab state ──
  const [rlTotalRequests, setRlTotalRequests] = useState(50);
  const [rlConcurrency, setRlConcurrency] = useState(10);
  const [rlDelay, setRlDelay] = useState(0);
  const [rlResult, setRlResult] = useState<RateLimitResult | null>(null);

  // ── Load test tab state ──
  const [ltDuration, setLtDuration] = useState(10);
  const [ltConcurrency, setLtConcurrency] = useState(10);
  const [ltRampUp, setLtRampUp] = useState(0);
  const [ltResult, setLtResult] = useState<LoadTestResult | null>(null);

  // ── Security tab state ──
  const [secResult, setSecResult] = useState<SecurityResult | null>(null);
  const [expandedChecks, setExpandedChecks] = useState<Set<number>>(new Set());

  const { loading, error, sendRequest, testRateLimit, testLoad, testSecurity } = useApiTesting();

  const headersObj = useCallback(() => {
    const obj: Record<string, string> = {};
    headers.forEach(({ key, value }) => {
      if (key.trim()) obj[key.trim()] = value;
    });
    return Object.keys(obj).length > 0 ? obj : undefined;
  }, [headers]);

  const handleSendRequest = async () => {
    if (!url) return;
    const result = await sendRequest({
      method,
      url,
      headers: headersObj(),
      body: body || undefined,
    });
    if (result) setResponse(result);
  };

  const handleRateLimitTest = async () => {
    if (!url) return;
    const result = await testRateLimit({
      method,
      url,
      headers: headersObj(),
      body: body || undefined,
      totalRequests: rlTotalRequests,
      concurrency: rlConcurrency,
      delayMs: rlDelay || undefined,
    });
    if (result) setRlResult(result);
  };

  const handleLoadTest = async () => {
    if (!url) return;
    const result = await testLoad({
      method,
      url,
      headers: headersObj(),
      body: body || undefined,
      duration: ltDuration,
      concurrency: ltConcurrency,
      rampUp: ltRampUp || undefined,
    });
    if (result) setLtResult(result);
  };

  const handleSecurityTest = async () => {
    if (!url) return;
    const result = await testSecurity({
      method,
      url,
      headers: headersObj(),
      body: body || undefined,
    });
    if (result) setSecResult(result);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const formatJson = (str: string) => {
    try {
      return JSON.stringify(JSON.parse(str), null, 2);
    } catch {
      return str;
    }
  };

  const tabs: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: 'request', label: 'Request', icon: Send },
    { id: 'rate-limit', label: 'Rate Limit', icon: Gauge },
    { id: 'load-test', label: 'Load Test', icon: Activity },
    { id: 'security', label: 'Security', icon: Shield },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
            <Zap className="h-5 w-5" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">API Testing</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Send requests, test rate limits, run load tests, and scan for security vulnerabilities.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 rounded-xl border border-border/50 bg-secondary/30 p-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all ${
                activeTab === tab.id
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* URL Bar */}
      <div className="flex gap-2">
        <select
          value={method}
          onChange={(e) => setMethod(e.target.value)}
          className={`rounded-lg border border-input bg-background px-3 py-2.5 text-sm font-semibold ${METHOD_COLORS[method] || ''}`}
        >
          {METHODS.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://api.example.com/endpoint"
          className="flex-1 rounded-lg border border-input bg-background px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !loading) {
              if (activeTab === 'request') handleSendRequest();
              else if (activeTab === 'rate-limit') handleRateLimitTest();
              else if (activeTab === 'load-test') handleLoadTest();
              else handleSecurityTest();
            }
          }}
        />
        <button
          onClick={() => {
            if (activeTab === 'request') handleSendRequest();
            else if (activeTab === 'rate-limit') handleRateLimitTest();
            else if (activeTab === 'load-test') handleLoadTest();
            else handleSecurityTest();
          }}
          disabled={loading || !url}
          className="flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          {loading ? 'Running...' : 'Send'}
        </button>
      </div>

      {/* Headers */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <button
            onClick={() => setShowBody(!showBody)}
            className="flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            {showBody ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            Headers & Body
            {headers.length > 0 && (
              <span className="ml-1 rounded-full bg-primary/10 px-1.5 text-xs text-primary">{headers.length}</span>
            )}
          </button>
          <button
            onClick={() => setHeaders([...headers, { key: '', value: '' }])}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <Plus className="h-3 w-3" /> Add Header
          </button>
        </div>

        {showBody && (
          <div className="space-y-3 rounded-xl border border-border/50 bg-secondary/20 p-4">
            {headers.length > 0 && (
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground">HEADERS</label>
                {headers.map((h, i) => (
                  <HeaderRow
                    key={i}
                    pair={h}
                    onChange={(key, value) => {
                      const newHeaders = [...headers];
                      newHeaders[i] = { key, value };
                      setHeaders(newHeaders);
                    }}
                    onRemove={() => setHeaders(headers.filter((_, idx) => idx !== i))}
                  />
                ))}
              </div>
            )}
            {!['GET', 'HEAD'].includes(method) && (
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground">BODY</label>
                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder='{"key": "value"}'
                  className="h-32 w-full rounded-lg border border-input bg-background p-3 font-mono text-sm outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* ═══════ Request Tab ═══════ */}
      {activeTab === 'request' && response && (
        <div className="space-y-4 rounded-2xl border border-border/50 bg-card p-6">
          {/* Response meta */}
          <div className="flex flex-wrap items-center gap-4">
            <StatusBadge status={response.status} />
            <span className="text-sm text-muted-foreground">{response.statusText}</span>
            <div className="flex items-center gap-1 text-sm text-muted-foreground">
              <Clock className="h-3.5 w-3.5" />
              {response.time}ms
            </div>
            <span className="text-sm text-muted-foreground">{formatBytes(response.size)}</span>
            <button
              onClick={() => copyToClipboard(response.body)}
              className="ml-auto flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <Copy className="h-3 w-3" /> Copy
            </button>
          </div>

          {/* Body / Headers toggle */}
          <div className="flex gap-1 border-b border-border">
            <button
              onClick={() => setResponseTab('body')}
              className={`px-3 py-1.5 text-sm font-medium transition-colors ${
                responseTab === 'body' ? 'border-b-2 border-primary text-foreground' : 'text-muted-foreground'
              }`}
            >
              Body
            </button>
            <button
              onClick={() => setResponseTab('headers')}
              className={`px-3 py-1.5 text-sm font-medium transition-colors ${
                responseTab === 'headers' ? 'border-b-2 border-primary text-foreground' : 'text-muted-foreground'
              }`}
            >
              Headers ({Object.keys(response.headers).length})
            </button>
          </div>

          {responseTab === 'body' ? (
            <pre className="max-h-96 overflow-auto rounded-lg bg-secondary/30 p-4 font-mono text-sm">
              {formatJson(response.body)}
            </pre>
          ) : (
            <div className="space-y-1">
              {Object.entries(response.headers).map(([key, value]) => (
                <div key={key} className="flex gap-2 text-sm">
                  <span className="font-medium text-primary">{key}:</span>
                  <span className="text-muted-foreground break-all">{value}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ═══════ Rate Limit Tab ═══════ */}
      {activeTab === 'rate-limit' && (
        <div className="space-y-6">
          {/* Config */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">TOTAL REQUESTS</label>
              <input
                type="number"
                value={rlTotalRequests}
                onChange={(e) => setRlTotalRequests(Number(e.target.value))}
                min={1}
                max={500}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">CONCURRENCY</label>
              <input
                type="number"
                value={rlConcurrency}
                onChange={(e) => setRlConcurrency(Number(e.target.value))}
                min={1}
                max={50}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">DELAY BETWEEN (ms)</label>
              <input
                type="number"
                value={rlDelay}
                onChange={(e) => setRlDelay(Number(e.target.value))}
                min={0}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>

          {/* Results */}
          {rlResult && (
            <div className="space-y-4">
              {/* Stats cards */}
              <div className="grid gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-border/50 bg-card p-4">
                  <p className="text-xs text-muted-foreground">Success</p>
                  <p className="text-2xl font-bold text-green-400">{rlResult.successCount}</p>
                </div>
                <div className="rounded-xl border border-border/50 bg-card p-4">
                  <p className="text-xs text-muted-foreground">Rate Limited (429)</p>
                  <p className="text-2xl font-bold text-yellow-400">{rlResult.rateLimitedCount}</p>
                </div>
                <div className="rounded-xl border border-border/50 bg-card p-4">
                  <p className="text-xs text-muted-foreground">Failed</p>
                  <p className="text-2xl font-bold text-red-400">{rlResult.failCount}</p>
                </div>
                <div className="rounded-xl border border-border/50 bg-card p-4">
                  <p className="text-xs text-muted-foreground">Avg Response</p>
                  <p className="text-2xl font-bold">{rlResult.avgResponseTime}ms</p>
                </div>
              </div>

              {/* Rate limit headers */}
              {rlResult.rateLimitHeaders && Object.keys(rlResult.rateLimitHeaders).length > 0 && (
                <div className="rounded-xl border border-yellow-500/30 bg-yellow-500/5 p-4">
                  <h4 className="mb-2 text-sm font-medium text-yellow-400">Rate Limit Headers Detected</h4>
                  <div className="space-y-1">
                    {Object.entries(rlResult.rateLimitHeaders).map(([key, value]) => (
                      <div key={key} className="flex gap-2 text-sm">
                        <span className="font-mono text-yellow-400">{key}:</span>
                        <span className="text-muted-foreground">{value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Status code breakdown */}
              <div className="rounded-xl border border-border/50 bg-card p-4">
                <h4 className="mb-3 text-sm font-medium">Status Code Distribution</h4>
                <div className="space-y-2">
                  {Object.entries(rlResult.statusCodes)
                    .sort(([a], [b]) => Number(a) - Number(b))
                    .map(([code, count]) => {
                      const pct = (count / rlResult.totalRequests) * 100;
                      return (
                        <div key={code} className="flex items-center gap-3">
                          <StatusBadge status={Number(code)} />
                          <div className="flex-1">
                            <div className="h-2 rounded-full bg-secondary">
                              <div
                                className={`h-full rounded-full ${
                                  Number(code) < 300
                                    ? 'bg-green-500'
                                    : Number(code) === 429
                                      ? 'bg-yellow-500'
                                      : 'bg-red-500'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                          <span className="text-sm text-muted-foreground w-16 text-right">
                            {count} ({pct.toFixed(0)}%)
                          </span>
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* Response time chart (simple bar visualization) */}
              <div className="rounded-xl border border-border/50 bg-card p-4">
                <h4 className="mb-3 text-sm font-medium">Response Times</h4>
                <div className="flex items-end gap-px h-32">
                  {rlResult.responses.map((r) => {
                    const maxTime = rlResult.maxResponseTime || 1;
                    const height = Math.max(2, (r.time / maxTime) * 100);
                    return (
                      <div
                        key={r.index}
                        className={`flex-1 min-w-[2px] rounded-t transition-all ${
                          r.rateLimited
                            ? 'bg-yellow-500'
                            : r.status >= 200 && r.status < 400
                              ? 'bg-emerald-500/70'
                              : 'bg-red-500'
                        }`}
                        style={{ height: `${height}%` }}
                        title={`#${r.index + 1}: ${r.status} - ${r.time}ms`}
                      />
                    );
                  })}
                </div>
                <div className="mt-2 flex justify-between text-xs text-muted-foreground">
                  <span>Min: {rlResult.minResponseTime}ms</span>
                  <span>Avg: {rlResult.avgResponseTime}ms</span>
                  <span>Max: {rlResult.maxResponseTime}ms</span>
                </div>
              </div>

              {/* Analysis */}
              <div className="rounded-xl border border-border/50 bg-card p-4">
                <h4 className="mb-2 text-sm font-medium">AI Analysis</h4>
                <p className="text-sm text-muted-foreground leading-relaxed">{rlResult.analysis}</p>
              </div>

              {/* Summary stats */}
              <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                <span>Total Duration: {(rlResult.totalDuration / 1000).toFixed(2)}s</span>
                <span>RPS: {rlResult.requestsPerSecond}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ═══════ Load Test Tab ═══════ */}
      {activeTab === 'load-test' && (
        <div className="space-y-6">
          {/* Config */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">DURATION (seconds)</label>
              <input
                type="number"
                value={ltDuration}
                onChange={(e) => setLtDuration(Number(e.target.value))}
                min={1}
                max={120}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">CONCURRENT USERS</label>
              <input
                type="number"
                value={ltConcurrency}
                onChange={(e) => setLtConcurrency(Number(e.target.value))}
                min={1}
                max={100}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">RAMP-UP (seconds)</label>
              <input
                type="number"
                value={ltRampUp}
                onChange={(e) => setLtRampUp(Number(e.target.value))}
                min={0}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>

          {/* Results */}
          {ltResult && (
            <div className="space-y-4">
              {/* Stats cards */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-border/50 bg-card p-4">
                  <p className="text-xs text-muted-foreground">Total Requests</p>
                  <p className="text-2xl font-bold">{ltResult.totalRequests}</p>
                </div>
                <div className="rounded-xl border border-border/50 bg-card p-4">
                  <p className="text-xs text-muted-foreground">Requests/sec</p>
                  <p className="text-2xl font-bold text-emerald-400">{ltResult.requestsPerSecond}</p>
                </div>
                <div className="rounded-xl border border-border/50 bg-card p-4">
                  <p className="text-xs text-muted-foreground">Success Rate</p>
                  <p className="text-2xl font-bold text-green-400">
                    {ltResult.totalRequests > 0
                      ? ((ltResult.successCount / ltResult.totalRequests) * 100).toFixed(1)
                      : 0}
                    %
                  </p>
                </div>
                <div className="rounded-xl border border-border/50 bg-card p-4">
                  <p className="text-xs text-muted-foreground">Errors</p>
                  <p className={`text-2xl font-bold ${ltResult.failCount > 0 ? 'text-red-400' : 'text-muted-foreground'}`}>
                    {ltResult.failCount}
                  </p>
                </div>
              </div>

              {/* Percentiles */}
              <div className="rounded-xl border border-border/50 bg-card p-4">
                <h4 className="mb-3 text-sm font-medium">Response Time Percentiles</h4>
                <div className="grid gap-3 sm:grid-cols-5">
                  {[
                    { label: 'Min', value: ltResult.minResponseTime },
                    { label: 'P50', value: ltResult.p50 },
                    { label: 'P90', value: ltResult.p90 },
                    { label: 'P95', value: ltResult.p95 },
                    { label: 'P99', value: ltResult.p99 },
                  ].map((p) => (
                    <div key={p.label} className="text-center">
                      <p className="text-xs text-muted-foreground">{p.label}</p>
                      <p className="text-lg font-semibold">{p.value}ms</p>
                    </div>
                  ))}
                </div>
                {/* Visual percentile bar */}
                <div className="mt-4 relative h-3 rounded-full bg-secondary overflow-hidden">
                  <div
                    className="absolute inset-y-0 left-0 bg-green-500 rounded-l-full"
                    style={{ width: `${(ltResult.p50 / ltResult.maxResponseTime) * 100}%` }}
                  />
                  <div
                    className="absolute inset-y-0 bg-yellow-500"
                    style={{
                      left: `${(ltResult.p50 / ltResult.maxResponseTime) * 100}%`,
                      width: `${((ltResult.p90 - ltResult.p50) / ltResult.maxResponseTime) * 100}%`,
                    }}
                  />
                  <div
                    className="absolute inset-y-0 bg-orange-500"
                    style={{
                      left: `${(ltResult.p90 / ltResult.maxResponseTime) * 100}%`,
                      width: `${((ltResult.p99 - ltResult.p90) / ltResult.maxResponseTime) * 100}%`,
                    }}
                  />
                  <div
                    className="absolute inset-y-0 bg-red-500 rounded-r-full"
                    style={{
                      left: `${(ltResult.p99 / ltResult.maxResponseTime) * 100}%`,
                      width: `${((ltResult.maxResponseTime - ltResult.p99) / ltResult.maxResponseTime) * 100}%`,
                    }}
                  />
                </div>
                <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
                  <span>P50</span>
                  <span>P90</span>
                  <span>P99</span>
                  <span>Max: {ltResult.maxResponseTime}ms</span>
                </div>
              </div>

              {/* Timeline chart */}
              {ltResult.timeline.length > 0 && (
                <div className="rounded-xl border border-border/50 bg-card p-4">
                  <h4 className="mb-3 text-sm font-medium">Throughput Over Time</h4>
                  <div className="flex items-end gap-1 h-32">
                    {ltResult.timeline.map((t) => {
                      const maxReq = Math.max(...ltResult.timeline.map((x) => x.requests));
                      const height = Math.max(4, (t.requests / (maxReq || 1)) * 100);
                      return (
                        <div key={t.second} className="flex-1 flex flex-col items-center gap-0.5">
                          <div
                            className={`w-full rounded-t ${t.errors > 0 ? 'bg-red-500/70' : 'bg-emerald-500/70'}`}
                            style={{ height: `${height}%` }}
                            title={`${t.second}s: ${t.requests} req, avg ${t.avgTime}ms${t.errors > 0 ? `, ${t.errors} errors` : ''}`}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-2 flex justify-between text-xs text-muted-foreground">
                    <span>0s</span>
                    <span>{ltResult.timeline[ltResult.timeline.length - 1]?.second}s</span>
                  </div>
                </div>
              )}

              {/* Status codes */}
              <div className="rounded-xl border border-border/50 bg-card p-4">
                <h4 className="mb-3 text-sm font-medium">Status Codes</h4>
                <div className="flex flex-wrap gap-3">
                  {Object.entries(ltResult.statusCodes)
                    .sort(([a], [b]) => Number(a) - Number(b))
                    .map(([code, count]) => (
                      <div key={code} className="flex items-center gap-2 rounded-lg border border-border/50 px-3 py-1.5">
                        <StatusBadge status={Number(code)} />
                        <span className="text-sm font-medium">{count}</span>
                      </div>
                    ))}
                </div>
              </div>

              {/* Analysis */}
              <div className="rounded-xl border border-border/50 bg-card p-4">
                <h4 className="mb-2 text-sm font-medium">AI Analysis</h4>
                <p className="text-sm text-muted-foreground leading-relaxed">{ltResult.analysis}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ═══════ Security Tab ═══════ */}
      {activeTab === 'security' && secResult && (
        <div className="space-y-4">
          {/* Score card */}
          <div className="flex items-center gap-6 rounded-2xl border border-border/50 bg-card p-6">
            <div
              className={`flex h-20 w-20 items-center justify-center rounded-2xl text-3xl font-bold ${
                secResult.score >= 80
                  ? 'bg-green-500/10 text-green-400'
                  : secResult.score >= 60
                    ? 'bg-yellow-500/10 text-yellow-400'
                    : 'bg-red-500/10 text-red-400'
              }`}
            >
              {secResult.grade}
            </div>
            <div>
              <p className="text-3xl font-bold">{secResult.score}/100</p>
              <p className="text-sm text-muted-foreground mt-1">{secResult.summary}</p>
            </div>
          </div>

          {/* Category stats */}
          <div className="grid gap-3 sm:grid-cols-4">
            {(['pass', 'fail', 'warn', 'info'] as const).map((status) => {
              const count = secResult.checks.filter((c) => c.status === status).length;
              const labels = { pass: 'Passed', fail: 'Failed', warn: 'Warnings', info: 'Info' };
              const colors = {
                pass: 'text-green-400 bg-green-500/10',
                fail: 'text-red-400 bg-red-500/10',
                warn: 'text-yellow-400 bg-yellow-500/10',
                info: 'text-blue-400 bg-blue-500/10',
              };
              return (
                <div key={status} className={`rounded-xl border border-border/50 bg-card p-4 ${colors[status]}`}>
                  <p className="text-xs opacity-70">{labels[status]}</p>
                  <p className="text-2xl font-bold">{count}</p>
                </div>
              );
            })}
          </div>

          {/* Checks list */}
          <div className="space-y-2">
            {secResult.checks.map((check, i) => {
              const expanded = expandedChecks.has(i);
              return (
                <div key={i} className="rounded-xl border border-border/50 bg-card overflow-hidden">
                  <button
                    onClick={() => {
                      const next = new Set(expandedChecks);
                      expanded ? next.delete(i) : next.add(i);
                      setExpandedChecks(next);
                    }}
                    className="flex w-full items-center gap-3 p-4 text-left hover:bg-secondary/30 transition-colors"
                  >
                    <CheckIcon status={check.status} />
                    <div className="flex-1">
                      <span className="text-sm font-medium">{check.name}</span>
                      <span className="ml-2 rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">
                        {check.category}
                      </span>
                    </div>
                    {expanded ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                  </button>
                  {expanded && (
                    <div className="border-t border-border/50 bg-secondary/10 px-4 py-3 space-y-2">
                      <p className="text-sm text-muted-foreground">{check.description}</p>
                      {check.recommendation && (
                        <div className="flex items-start gap-2 rounded-lg bg-primary/5 p-2">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 text-primary shrink-0" />
                          <p className="text-sm text-primary">{check.recommendation}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
