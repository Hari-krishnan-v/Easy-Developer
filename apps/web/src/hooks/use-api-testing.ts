import { useState, useCallback } from 'react';
import { aiClient } from '@/lib/api-client';

export interface ApiTestRequest {
  method: string;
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

export interface RateLimitResult {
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
  responses: Array<{ index: number; status: number; time: number; rateLimited: boolean }>;
  rateLimitHeaders?: Record<string, string>;
  analysis: string;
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
  timeline: Array<{ second: number; requests: number; avgTime: number; errors: number }>;
  analysis: string;
}

export interface SecurityResult {
  score: number;
  grade: string;
  checks: Array<{
    name: string;
    category: string;
    status: 'pass' | 'fail' | 'warn' | 'info';
    description: string;
    recommendation?: string;
  }>;
  summary: string;
}

export function useApiTesting() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendRequest = useCallback(async (req: ApiTestRequest): Promise<ApiTestResponse | null> => {
    setLoading(true);
    setError(null);
    try {
      const res = await aiClient.post('/tools/api-test/send', req);
      return res.data.data ?? res.data;
    } catch (err: any) {
      setError(err.response?.data?.message || err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const testRateLimit = useCallback(async (req: {
    method: string;
    url: string;
    headers?: Record<string, string>;
    body?: string;
    totalRequests: number;
    concurrency: number;
    delayMs?: number;
  }): Promise<RateLimitResult | null> => {
    setLoading(true);
    setError(null);
    try {
      const res = await aiClient.post('/tools/api-test/rate-limit', req);
      return res.data.data ?? res.data;
    } catch (err: any) {
      setError(err.response?.data?.message || err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const testLoad = useCallback(async (req: {
    method: string;
    url: string;
    headers?: Record<string, string>;
    body?: string;
    duration: number;
    concurrency: number;
    rampUp?: number;
  }): Promise<LoadTestResult | null> => {
    setLoading(true);
    setError(null);
    try {
      const res = await aiClient.post('/tools/api-test/load', req);
      return res.data.data ?? res.data;
    } catch (err: any) {
      setError(err.response?.data?.message || err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const testSecurity = useCallback(async (req: {
    method: string;
    url: string;
    headers?: Record<string, string>;
    body?: string;
  }): Promise<SecurityResult | null> => {
    setLoading(true);
    setError(null);
    try {
      const res = await aiClient.post('/tools/api-test/security', req);
      return res.data.data ?? res.data;
    } catch (err: any) {
      setError(err.response?.data?.message || err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return { loading, error, sendRequest, testRateLimit, testLoad, testSecurity };
}
