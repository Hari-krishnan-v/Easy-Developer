import { NextRequest } from 'next/server';

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:4001';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { conversationId, content, systemPrompt } = body;

  const token = req.headers.get('authorization');

  const response = await fetch(
    `${AI_SERVICE_URL}/api/conversations/${conversationId}/messages`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: token } : {}),
      },
      body: JSON.stringify({ content, systemPrompt }),
    },
  );

  if (!response.ok) {
    return new Response(JSON.stringify({ error: 'AI service error' }), {
      status: response.status,
    });
  }

  return new Response(response.body, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  });
}
