import { Injectable, Logger } from '@nestjs/common';
import { LlmService } from '../llm/llm.service';

export interface ApiTestRequest {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';
  url: string;
  headers?: Record<string, string>;
  body?: string;
  params?: Record<string, string>;
  timeout?: number;
}

export interface ApiTestResponse {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  body: string;
  size: number;
  time: number;
}

export interface RateLimitTestRequest {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  url: string;
  headers?: Record<string, string>;
  body?: string;
  totalRequests: number;
  concurrency: number;
  delayMs?: number;
}

export interface RateLimitTestResult {
  totalRequests: number;
  successCount: number;
  failCount: number;
  rateLimitedCount: number;
  statusCodes: Record<number, number>;
  avgResponseTime: number;
  minResponseTime: number;
  maxResponseTime: number;
  totalDuration: number;
  requestsPerSecond: number;
  responses: Array<{
    index: number;
    status: number;
    time: number;
    rateLimited: boolean;
  }>;
  rateLimitHeaders?: Record<string, string>;
  analysis: string;
}

export interface LoadTestRequest {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  url: string;
  headers?: Record<string, string>;
  body?: string;
  duration: number;
  concurrency: number;
  rampUp?: number;
}

export interface LoadTestResult {
  totalRequests: number;
  successCount: number;
  failCount: number;
  statusCodes: Record<number, number>;
  avgResponseTime: number;
  minResponseTime: number;
  maxResponseTime: number;
  p50: number;
  p90: number;
  p95: number;
  p99: number;
  requestsPerSecond: number;
  totalDuration: number;
  timeline: Array<{
    second: number;
    requests: number;
    avgTime: number;
    errors: number;
  }>;
  analysis: string;
}

export interface SecurityTestRequest {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  url: string;
  headers?: Record<string, string>;
  body?: string;
}

export interface SecurityTestResult {
  score: number;
  grade: string;
  checks: Array<{
    name: string;
    category: 'headers' | 'cors' | 'auth' | 'injection' | 'ssl' | 'info-leak';
    status: 'pass' | 'fail' | 'warn' | 'info';
    description: string;
    recommendation?: string;
  }>;
  summary: string;
}

@Injectable()
export class ApiTestingService {
  private readonly logger = new Logger(ApiTestingService.name);

  constructor(private readonly llm: LlmService) {}

  // ─── Single API Request (Postman-like) ───────────────────────────

  async sendRequest(req: ApiTestRequest): Promise<ApiTestResponse> {
    const start = Date.now();
    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(),
      req.timeout || 30000,
    );

    try {
      let url = req.url;
      if (req.params && Object.keys(req.params).length > 0) {
        const searchParams = new URLSearchParams(req.params);
        url += (url.includes('?') ? '&' : '?') + searchParams.toString();
      }

      const fetchOptions: RequestInit = {
        method: req.method,
        headers: req.headers || {},
        signal: controller.signal,
      };

      if (req.body && !['GET', 'HEAD'].includes(req.method)) {
        fetchOptions.body = req.body;
        if (
          !req.headers?.['Content-Type'] &&
          !req.headers?.['content-type']
        ) {
          (fetchOptions.headers as Record<string, string>)['Content-Type'] =
            'application/json';
        }
      }

      const response = await fetch(url, fetchOptions);
      const time = Date.now() - start;
      const responseBody = await response.text();

      const headers: Record<string, string> = {};
      response.headers.forEach((value, key) => {
        headers[key] = value;
      });

      return {
        status: response.status,
        statusText: response.statusText,
        headers,
        body: responseBody,
        size: new TextEncoder().encode(responseBody).length,
        time,
      };
    } catch (error: any) {
      const time = Date.now() - start;
      if (error.name === 'AbortError') {
        return {
          status: 0,
          statusText: 'Request Timeout',
          headers: {},
          body: `Request timed out after ${req.timeout || 30000}ms`,
          size: 0,
          time,
        };
      }
      return {
        status: 0,
        statusText: 'Network Error',
        headers: {},
        body: error.message || 'Failed to connect',
        size: 0,
        time,
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  // ─── Rate Limit Testing ──────────────────────────────────────────

  async testRateLimit(req: RateLimitTestRequest): Promise<RateLimitTestResult> {
    const results: Array<{
      index: number;
      status: number;
      time: number;
      rateLimited: boolean;
      headers: Record<string, string>;
    }> = [];

    const startTime = Date.now();
    const concurrency = Math.min(req.concurrency, 50);
    const delayMs = req.delayMs || 0;

    let completed = 0;
    const pending: Promise<void>[] = [];

    const sendOne = async (index: number) => {
      if (delayMs > 0 && index > 0) {
        await new Promise((r) => setTimeout(r, delayMs));
      }

      const start = Date.now();
      try {
        const fetchOptions: RequestInit = {
          method: req.method,
          headers: req.headers || {},
        };
        if (req.body && !['GET', 'HEAD'].includes(req.method)) {
          fetchOptions.body = req.body;
        }

        const response = await fetch(req.url, fetchOptions);
        const time = Date.now() - start;
        const headers: Record<string, string> = {};
        response.headers.forEach((v, k) => {
          headers[k] = v;
        });

        const rateLimited = response.status === 429;
        results.push({ index, status: response.status, time, rateLimited, headers });
      } catch {
        results.push({
          index,
          status: 0,
          time: Date.now() - start,
          rateLimited: false,
          headers: {},
        });
      }
      completed++;
    };

    // Send in batches respecting concurrency
    for (let i = 0; i < req.totalRequests; i++) {
      const promise = sendOne(i);
      pending.push(promise);

      if (pending.length >= concurrency) {
        await Promise.race(pending);
        // Remove resolved promises
        for (let j = pending.length - 1; j >= 0; j--) {
          const settled = await Promise.race([
            pending[j].then(() => true),
            Promise.resolve(false),
          ]);
          if (settled) pending.splice(j, 1);
        }
      }
    }
    await Promise.all(pending);

    const totalDuration = Date.now() - startTime;
    results.sort((a, b) => a.index - b.index);

    const statusCodes: Record<number, number> = {};
    let rateLimitedCount = 0;
    const times: number[] = [];
    let rateLimitHeaders: Record<string, string> | undefined;

    for (const r of results) {
      statusCodes[r.status] = (statusCodes[r.status] || 0) + 1;
      times.push(r.time);
      if (r.rateLimited) {
        rateLimitedCount++;
        if (!rateLimitHeaders) {
          const rlHeaders: Record<string, string> = {};
          for (const [k, v] of Object.entries(r.headers)) {
            const lower = k.toLowerCase();
            if (
              lower.includes('ratelimit') ||
              lower.includes('rate-limit') ||
              lower.includes('retry-after') ||
              lower.includes('x-ratelimit')
            ) {
              rlHeaders[k] = v;
            }
          }
          if (Object.keys(rlHeaders).length > 0) rateLimitHeaders = rlHeaders;
        }
      }
    }

    const successCount = results.filter((r) => r.status >= 200 && r.status < 400).length;
    const failCount = results.filter((r) => r.status === 0 || r.status >= 500).length;
    const avgTime = times.reduce((a, b) => a + b, 0) / times.length;

    let analysis = '';
    try {
      analysis = await this.llm.chat(
        [
          {
            role: 'user',
            content: `Analyze this rate limit test result briefly (3-4 sentences):
URL: ${req.url}, Total: ${req.totalRequests}, Concurrency: ${concurrency}
Success: ${successCount}, Rate Limited (429): ${rateLimitedCount}, Errors: ${failCount}
Avg Response Time: ${avgTime.toFixed(0)}ms
Status Codes: ${JSON.stringify(statusCodes)}
Rate Limit Headers: ${JSON.stringify(rateLimitHeaders || 'none')}`,
          },
        ],
        undefined,
        { temperature: 0.3 },
      );
    } catch {
      analysis = rateLimitedCount > 0
        ? `Rate limiting detected: ${rateLimitedCount}/${req.totalRequests} requests were throttled (HTTP 429). The API enforces rate limits at approximately ${successCount} requests per ${(totalDuration / 1000).toFixed(1)}s window.`
        : `No rate limiting detected across ${req.totalRequests} requests. The API accepted all requests with an average response time of ${avgTime.toFixed(0)}ms.`;
    }

    return {
      totalRequests: req.totalRequests,
      successCount,
      failCount,
      rateLimitedCount,
      statusCodes,
      avgResponseTime: Math.round(avgTime),
      minResponseTime: Math.min(...times),
      maxResponseTime: Math.max(...times),
      totalDuration,
      requestsPerSecond: Math.round((req.totalRequests / totalDuration) * 1000 * 100) / 100,
      responses: results.map(({ index, status, time, rateLimited }) => ({
        index,
        status,
        time,
        rateLimited,
      })),
      rateLimitHeaders,
      analysis,
    };
  }

  // ─── Load / Stress Testing ──────────────────────────────────────

  async testLoad(req: LoadTestRequest): Promise<LoadTestResult> {
    const durationMs = req.duration * 1000;
    const concurrency = Math.min(req.concurrency, 100);
    const rampUp = (req.rampUp || 0) * 1000;

    const allTimes: number[] = [];
    const allStatuses: number[] = [];
    const timeline: Map<number, { requests: number; totalTime: number; errors: number }> = new Map();

    const startTime = Date.now();
    let running = true;
    let activeWorkers = 0;

    const worker = async (workerId: number) => {
      while (running) {
        // Ramp-up: gradually add workers
        if (rampUp > 0) {
          const elapsed = Date.now() - startTime;
          const targetWorkers = Math.ceil((elapsed / rampUp) * concurrency);
          if (workerId >= targetWorkers) {
            await new Promise((r) => setTimeout(r, 100));
            continue;
          }
        }

        const reqStart = Date.now();
        try {
          const fetchOptions: RequestInit = {
            method: req.method,
            headers: req.headers || {},
          };
          if (req.body && !['GET', 'HEAD'].includes(req.method)) {
            fetchOptions.body = req.body;
          }

          const response = await fetch(req.url, fetchOptions);
          const time = Date.now() - reqStart;
          allTimes.push(time);
          allStatuses.push(response.status);

          const second = Math.floor((Date.now() - startTime) / 1000);
          const entry = timeline.get(second) || { requests: 0, totalTime: 0, errors: 0 };
          entry.requests++;
          entry.totalTime += time;
          if (response.status >= 400) entry.errors++;
          timeline.set(second, entry);
        } catch {
          const time = Date.now() - reqStart;
          allTimes.push(time);
          allStatuses.push(0);

          const second = Math.floor((Date.now() - startTime) / 1000);
          const entry = timeline.get(second) || { requests: 0, totalTime: 0, errors: 0 };
          entry.requests++;
          entry.totalTime += time;
          entry.errors++;
          timeline.set(second, entry);
        }

        if (Date.now() - startTime >= durationMs) {
          running = false;
        }
      }
    };

    const workers = Array.from({ length: concurrency }, (_, i) => worker(i));
    await Promise.all(workers);

    const totalDuration = Date.now() - startTime;
    const sorted = [...allTimes].sort((a, b) => a - b);
    const percentile = (p: number) => sorted[Math.floor(sorted.length * p)] || 0;

    const statusCodes: Record<number, number> = {};
    for (const s of allStatuses) {
      statusCodes[s] = (statusCodes[s] || 0) + 1;
    }

    const successCount = allStatuses.filter((s) => s >= 200 && s < 400).length;
    const failCount = allStatuses.filter((s) => s === 0 || s >= 500).length;
    const avgTime = allTimes.length > 0 ? allTimes.reduce((a, b) => a + b, 0) / allTimes.length : 0;

    const timelineArr = Array.from(timeline.entries())
      .sort(([a], [b]) => a - b)
      .map(([second, data]) => ({
        second,
        requests: data.requests,
        avgTime: Math.round(data.totalTime / data.requests),
        errors: data.errors,
      }));

    let analysis = '';
    try {
      analysis = await this.llm.chat(
        [
          {
            role: 'user',
            content: `Analyze this load test result briefly (4-5 sentences):
URL: ${req.url}, Duration: ${req.duration}s, Concurrency: ${concurrency}
Total Requests: ${allTimes.length}, Success: ${successCount}, Errors: ${failCount}
Avg: ${avgTime.toFixed(0)}ms, P50: ${percentile(0.5)}ms, P95: ${percentile(0.95)}ms, P99: ${percentile(0.99)}ms
RPS: ${((allTimes.length / totalDuration) * 1000).toFixed(1)}
Status Codes: ${JSON.stringify(statusCodes)}`,
          },
        ],
        undefined,
        { temperature: 0.3 },
      );
    } catch {
      analysis = `Load test completed: ${allTimes.length} requests over ${(totalDuration / 1000).toFixed(1)}s (${((allTimes.length / totalDuration) * 1000).toFixed(1)} RPS). P50=${percentile(0.5)}ms, P95=${percentile(0.95)}ms, P99=${percentile(0.99)}ms. ${failCount > 0 ? `${failCount} requests failed.` : 'No errors detected.'}`;
    }

    return {
      totalRequests: allTimes.length,
      successCount,
      failCount,
      statusCodes,
      avgResponseTime: Math.round(avgTime),
      minResponseTime: sorted[0] || 0,
      maxResponseTime: sorted[sorted.length - 1] || 0,
      p50: percentile(0.5),
      p90: percentile(0.9),
      p95: percentile(0.95),
      p99: percentile(0.99),
      requestsPerSecond: Math.round((allTimes.length / totalDuration) * 1000 * 100) / 100,
      totalDuration,
      timeline: timelineArr,
      analysis,
    };
  }

  // ─── Security Testing ────────────────────────────────────────────

  async testSecurity(req: SecurityTestRequest): Promise<SecurityTestResult> {
    const checks: SecurityTestResult['checks'] = [];

    // 1. Send initial request to collect headers
    const response = await this.sendRequest({
      method: req.method,
      url: req.url,
      headers: req.headers,
      body: req.body,
    });

    const h = response.headers;
    const hLower: Record<string, string> = {};
    for (const [k, v] of Object.entries(h)) {
      hLower[k.toLowerCase()] = v;
    }

    // ── Header Security Checks ──

    checks.push({
      name: 'Strict-Transport-Security (HSTS)',
      category: 'headers',
      status: hLower['strict-transport-security'] ? 'pass' : req.url.startsWith('https') ? 'fail' : 'info',
      description: hLower['strict-transport-security']
        ? `HSTS enabled: ${hLower['strict-transport-security']}`
        : 'HSTS header missing — browsers may allow HTTP downgrade.',
      recommendation: hLower['strict-transport-security']
        ? undefined
        : 'Add Strict-Transport-Security: max-age=31536000; includeSubDomains',
    });

    checks.push({
      name: 'Content-Security-Policy',
      category: 'headers',
      status: hLower['content-security-policy'] ? 'pass' : 'warn',
      description: hLower['content-security-policy']
        ? 'CSP header present'
        : 'No Content-Security-Policy header — increases XSS risk.',
      recommendation: hLower['content-security-policy']
        ? undefined
        : "Add a Content-Security-Policy header to restrict resource loading.",
    });

    checks.push({
      name: 'X-Content-Type-Options',
      category: 'headers',
      status: hLower['x-content-type-options'] === 'nosniff' ? 'pass' : 'fail',
      description: hLower['x-content-type-options'] === 'nosniff'
        ? 'nosniff enabled — MIME type sniffing prevented.'
        : 'X-Content-Type-Options: nosniff is missing.',
      recommendation: hLower['x-content-type-options'] === 'nosniff'
        ? undefined
        : 'Add X-Content-Type-Options: nosniff',
    });

    checks.push({
      name: 'X-Frame-Options',
      category: 'headers',
      status: hLower['x-frame-options'] ? 'pass' : 'warn',
      description: hLower['x-frame-options']
        ? `Clickjacking protection: ${hLower['x-frame-options']}`
        : 'X-Frame-Options missing — page may be embedded in iframes (clickjacking risk).',
      recommendation: hLower['x-frame-options']
        ? undefined
        : 'Add X-Frame-Options: DENY or SAMEORIGIN',
    });

    checks.push({
      name: 'X-XSS-Protection',
      category: 'headers',
      status: hLower['x-xss-protection'] ? 'pass' : 'info',
      description: hLower['x-xss-protection']
        ? `XSS protection: ${hLower['x-xss-protection']}`
        : 'X-XSS-Protection header not set (modern browsers rely on CSP instead).',
    });

    checks.push({
      name: 'Referrer-Policy',
      category: 'headers',
      status: hLower['referrer-policy'] ? 'pass' : 'warn',
      description: hLower['referrer-policy']
        ? `Referrer policy: ${hLower['referrer-policy']}`
        : 'No Referrer-Policy set — full URL may leak to third parties.',
      recommendation: hLower['referrer-policy']
        ? undefined
        : 'Add Referrer-Policy: strict-origin-when-cross-origin',
    });

    checks.push({
      name: 'Permissions-Policy',
      category: 'headers',
      status: hLower['permissions-policy'] || hLower['feature-policy'] ? 'pass' : 'info',
      description: hLower['permissions-policy'] || hLower['feature-policy']
        ? 'Permissions/Feature policy is set.'
        : 'No Permissions-Policy header — browser features are not restricted.',
      recommendation: !hLower['permissions-policy'] && !hLower['feature-policy']
        ? 'Add Permissions-Policy to restrict camera, microphone, geolocation, etc.'
        : undefined,
    });

    // ── CORS Checks ──

    const corsResponse = await this.sendRequest({
      method: 'OPTIONS',
      url: req.url,
      headers: {
        ...req.headers,
        Origin: 'https://evil-attacker-site.com',
        'Access-Control-Request-Method': 'POST',
      },
    });

    const corsHeaders: Record<string, string> = {};
    for (const [k, v] of Object.entries(corsResponse.headers)) {
      corsHeaders[k.toLowerCase()] = v;
    }

    const allowOrigin = corsHeaders['access-control-allow-origin'];
    if (allowOrigin === '*') {
      checks.push({
        name: 'CORS Allow-Origin Wildcard',
        category: 'cors',
        status: 'fail',
        description: 'Access-Control-Allow-Origin is set to * — any site can make requests.',
        recommendation: 'Restrict CORS to specific trusted origins instead of using wildcard.',
      });
    } else if (allowOrigin === 'https://evil-attacker-site.com') {
      checks.push({
        name: 'CORS Origin Reflection',
        category: 'cors',
        status: 'fail',
        description: 'Server reflects any Origin header — effectively no CORS protection.',
        recommendation: 'Validate Origin against an allowlist instead of reflecting it.',
      });
    } else {
      checks.push({
        name: 'CORS Configuration',
        category: 'cors',
        status: allowOrigin ? 'pass' : 'info',
        description: allowOrigin
          ? `CORS restricted to: ${allowOrigin}`
          : 'No CORS headers returned — API may only be accessible from same origin.',
      });
    }

    const allowCreds = corsHeaders['access-control-allow-credentials'];
    if (allowCreds === 'true' && allowOrigin === '*') {
      checks.push({
        name: 'CORS Credentials with Wildcard',
        category: 'cors',
        status: 'fail',
        description: 'Credentials allowed with wildcard origin — critical security issue.',
        recommendation: 'Never combine Access-Control-Allow-Credentials: true with wildcard origin.',
      });
    }

    // ── Information Leakage ──

    const serverHeader = hLower['server'];
    const poweredBy = hLower['x-powered-by'];

    if (serverHeader) {
      checks.push({
        name: 'Server Header Exposure',
        category: 'info-leak',
        status: 'warn',
        description: `Server header reveals: "${serverHeader}" — helps attackers fingerprint your stack.`,
        recommendation: 'Remove or genericize the Server header.',
      });
    }

    if (poweredBy) {
      checks.push({
        name: 'X-Powered-By Exposure',
        category: 'info-leak',
        status: 'fail',
        description: `X-Powered-By reveals: "${poweredBy}" — directly exposes your framework.`,
        recommendation: 'Remove X-Powered-By header (e.g., app.disable("x-powered-by") in Express).',
      });
    }

    // Check if error response leaks stack traces
    if (response.body.includes('stack') && response.body.includes('at ')) {
      checks.push({
        name: 'Stack Trace Leakage',
        category: 'info-leak',
        status: 'fail',
        description: 'Response appears to contain stack trace information.',
        recommendation: 'Disable detailed error messages in production.',
      });
    }

    // ── Auth checks ──

    const authRequired = response.status === 401 || response.status === 403;
    if (!authRequired && !req.headers?.['Authorization']) {
      checks.push({
        name: 'Authentication Required',
        category: 'auth',
        status: 'warn',
        description: 'Endpoint accessible without authentication — verify this is intended.',
      });
    } else if (authRequired) {
      checks.push({
        name: 'Authentication Required',
        category: 'auth',
        status: 'pass',
        description: 'Endpoint correctly requires authentication.',
      });
    }

    // ── Score Calculation ──

    const weights = { pass: 10, info: 0, warn: -5, fail: -15 };
    const maxScore = checks.length * 10;
    const rawScore = checks.reduce((sum, c) => sum + weights[c.status], 0);
    const score = Math.max(0, Math.min(100, Math.round(((rawScore + maxScore) / (maxScore * 2)) * 100)));

    const grade =
      score >= 90 ? 'A' :
      score >= 80 ? 'B' :
      score >= 70 ? 'C' :
      score >= 60 ? 'D' : 'F';

    const passCount = checks.filter((c) => c.status === 'pass').length;
    const failCount = checks.filter((c) => c.status === 'fail').length;
    const warnCount = checks.filter((c) => c.status === 'warn').length;

    const summary = `Security score: ${score}/100 (Grade ${grade}). ${passCount} checks passed, ${failCount} failed, ${warnCount} warnings out of ${checks.length} total checks.`;

    return { score, grade, checks, summary };
  }
}
