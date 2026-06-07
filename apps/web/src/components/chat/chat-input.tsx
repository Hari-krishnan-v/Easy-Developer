'use client';

import { useState, useRef, useCallback } from 'react';
import { useChatStore } from '@/stores/chat-store';
import { useQueryClient } from '@tanstack/react-query';
import { aiClient } from '@/lib/api-client';

const AI_BASE = aiClient.defaults.baseURL || '/api/proxy/ai';

export function ChatInput({ conversationId }: { conversationId: string }) {
  const [input, setInput] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const queryClient = useQueryClient();
  const { isStreaming, setStreaming, setStreamingContent, appendStreamingContent } = useChatStore();

  const handleSend = useCallback(async () => {
    if (!input.trim() || isStreaming) return;

    const message = input.trim();
    setInput('');
    setStreaming(true);
    setStreamingContent('');

    try {
      const token = localStorage.getItem('accessToken');
      const userId = localStorage.getItem('userId');
      const response = await fetch(
        `${AI_BASE}/conversations/${conversationId}/messages`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(userId ? { 'x-user-id': userId } : {}),
          },
          body: JSON.stringify({ content: message }),
        },
      );

      if (!response.ok) throw new Error('Failed to send message');

      const reader = response.body?.getReader();
      if (!reader) throw new Error('No reader');

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data === '[DONE]') continue;

            try {
              const parsed = JSON.parse(data);
              if (parsed.type === 'text' && parsed.content) {
                appendStreamingContent(parsed.content);
              }
            } catch {
              // skip parse errors
            }
          }
        }
      }
    } catch (error) {
      console.error('Chat error:', error);
    } finally {
      setStreaming(false);
      setStreamingContent('');
      queryClient.invalidateQueries({ queryKey: ['conversation', conversationId] });
    }
  }, [input, isStreaming, conversationId, setStreaming, setStreamingContent, appendStreamingContent, queryClient]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="border-t border-border p-4">
      <div className="mx-auto flex max-w-3xl gap-2">
        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type a message... (Enter to send, Shift+Enter for new line)"
          rows={1}
          className="flex-1 resize-none rounded-lg border border-input bg-background px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-ring"
          disabled={isStreaming}
        />
        <button
          onClick={handleSend}
          disabled={isStreaming || !input.trim()}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {isStreaming ? '...' : 'Send'}
        </button>
      </div>
    </div>
  );
}
