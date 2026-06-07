import axios from 'axios';

/**
 * When running behind ngrok (or any single-origin deployment), all API calls
 * go through the Next.js proxy at /api/proxy/<service>/...
 *
 * Set NEXT_PUBLIC_USE_PROXY=true (or leave default) for ngrok / production.
 * Set NEXT_PUBLIC_USE_PROXY=false for local dev with direct service access.
 */
const USE_PROXY = process.env.NEXT_PUBLIC_USE_PROXY !== 'false';

// Direct URLs (local dev only)
const DIRECT_URLS = {
  gateway: process.env.NEXT_PUBLIC_GATEWAY_URL || 'http://localhost:4000',
  ai: process.env.NEXT_PUBLIC_AI_SERVICE_URL || 'http://localhost:4001',
  docs: process.env.NEXT_PUBLIC_DOCS_SERVICE_URL || 'http://localhost:4002',
  repo: process.env.NEXT_PUBLIC_REPO_SERVICE_URL || 'http://localhost:4003',
  security: process.env.NEXT_PUBLIC_SECURITY_SERVICE_URL || 'http://localhost:4004',
  report: process.env.NEXT_PUBLIC_REPORT_SERVICE_URL || 'http://localhost:4005',
  personal: process.env.NEXT_PUBLIC_PERSONALIZATION_SERVICE_URL || 'http://localhost:4006',
  voice: process.env.NEXT_PUBLIC_VOICE_SERVICE_URL || 'http://localhost:4007',
  training: process.env.NEXT_PUBLIC_TRAINING_SERVICE_URL || 'http://localhost:4008',
};

function getBaseURL(service: keyof typeof DIRECT_URLS): string {
  if (USE_PROXY) {
    // Proxy path: /api/proxy/<service> — the proxy appends /api when forwarding
    return `/api/proxy/${service}`;
  }
  return `${DIRECT_URLS[service]}/api`;
}

function createClient(service: keyof typeof DIRECT_URLS) {
  const client = axios.create({ baseURL: getBaseURL(service) });

  client.interceptors.request.use((config) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    const userId = typeof window !== 'undefined' ? localStorage.getItem('userId') : null;
    if (userId) {
      config.headers['x-user-id'] = userId;
    }
    return config;
  });

  client.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error.response?.status === 401 && typeof window !== 'undefined') {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        window.location.href = '/login';
      }
      return Promise.reject(error);
    },
  );

  return client;
}

export const apiClient = createClient('gateway');
export const aiClient = createClient('ai');
export const docsClient = createClient('docs');
export const repoClient = createClient('repo');
export const securityClient = createClient('security');
export const reportClient = createClient('report');
export const personalClient = createClient('personal');
export const trainingClient = createClient('training');

/**
 * Helper to get the voice service base URL (used by use-voice.ts for raw fetch calls).
 */
export function getVoiceServiceURL(): string {
  if (USE_PROXY) {
    return '/api/proxy/voice';
  }
  return `${DIRECT_URLS.voice}/api`;
}
