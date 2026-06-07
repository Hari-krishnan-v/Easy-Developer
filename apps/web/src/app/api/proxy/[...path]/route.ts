import { NextRequest, NextResponse } from 'next/server';

/**
 * Catch-all proxy route so the frontend only needs one public URL (ngrok).
 * Maps:  /api/proxy/<service>/<rest>  →  http://localhost:<port>/api/<rest>
 */

const SERVICE_MAP: Record<string, string> = {
  gateway: process.env.GATEWAY_URL || 'http://localhost:4000',
  ai: process.env.AI_SERVICE_URL || 'http://localhost:4001',
  docs: process.env.DOCS_SERVICE_URL || 'http://localhost:4002',
  repo: process.env.REPO_SERVICE_URL || 'http://localhost:4003',
  security: process.env.SECURITY_SERVICE_URL || 'http://localhost:4004',
  report: process.env.REPORT_SERVICE_URL || 'http://localhost:4005',
  personal: process.env.PERSONALIZATION_SERVICE_URL || 'http://localhost:4006',
  voice: process.env.VOICE_SERVICE_URL || 'http://localhost:4007',
  training: process.env.TRAINING_SERVICE_URL || 'http://localhost:4008',
};

async function proxyRequest(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const [service, ...rest] = path;
  const target = SERVICE_MAP[service];

  if (!target) {
    return NextResponse.json(
      { success: false, message: `Unknown service: ${service}` },
      { status: 404 },
    );
  }

  const targetPath = rest.length > 0 ? `/api/${rest.join('/')}` : '/api';

  // Preserve query string
  const url = new URL(req.url);
  const search = url.search || '';
  const targetUrl = `${target}${targetPath}${search}`;

  // Forward headers (skip host & connection)
  const headers = new Headers();
  req.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (lower !== 'host' && lower !== 'connection' && lower !== 'transfer-encoding') {
      headers.set(key, value);
    }
  });

  // Read body for non-GET/HEAD
  let body: BodyInit | null = null;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    body = await req.arrayBuffer();
    if ((body as ArrayBuffer).byteLength === 0) body = null;
  }

  try {
    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers,
      body,
    });

    // Check if response is streaming (SSE)
    const contentType = upstream.headers.get('content-type') || '';
    if (contentType.includes('text/event-stream') || contentType.includes('stream')) {
      return new Response(upstream.body, {
        status: upstream.status,
        headers: {
          'Content-Type': contentType,
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
        },
      });
    }

    // Regular response — forward status, headers, and body
    const responseHeaders = new Headers();
    upstream.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (lower !== 'transfer-encoding' && lower !== 'connection') {
        responseHeaders.set(key, value);
      }
    });

    const responseBody = await upstream.arrayBuffer();
    return new Response(responseBody, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        message: `Service "${service}" unreachable: ${error.message}`,
      },
      { status: 502 },
    );
  }
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const PATCH = proxyRequest;
export const DELETE = proxyRequest;
export const OPTIONS = proxyRequest;
export const HEAD = proxyRequest;
