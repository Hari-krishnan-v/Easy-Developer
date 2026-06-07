'use client';

import { useRouter } from 'next/navigation';
import { useConversations, useCreateConversation, useDeleteConversation } from '@/hooks/use-chat';
import { MessageSquare, Plus, Trash2, Clock } from 'lucide-react';

export default function ChatPage() {
  const router = useRouter();
  const { data: convData, isLoading } = useConversations();
  const createConversation = useCreateConversation();
  const deleteConversation = useDeleteConversation();

  const handleNewChat = async () => {
    const conv = await createConversation.mutateAsync('New Chat');
    router.push(`/chat/${conv.id}`);
  };

  const conversations = Array.isArray(convData) ? convData : convData?.conversations ?? [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <MessageSquare className="h-5 w-5 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight">Conversations</h1>
          </div>
          <p className="text-sm text-muted-foreground">Chat with AI models running locally via Ollama.</p>
        </div>
        <button
          onClick={handleNewChat}
          disabled={createConversation.isPending}
          className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/90 hover:shadow-primary/30 transition-all disabled:opacity-50 active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          {createConversation.isPending ? 'Creating...' : 'New Chat'}
        </button>
      </div>

      {/* List */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="skeleton h-20 w-full" />
          ))}
        </div>
      ) : conversations.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border/50 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
            <MessageSquare className="h-7 w-7 text-primary" />
          </div>
          <div>
            <p className="font-medium">No conversations yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Start a new chat to begin.</p>
          </div>
          <button
            onClick={handleNewChat}
            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Start Chat
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {conversations.map((conv: any) => (
            <div
              key={conv.id}
              className="group flex items-center justify-between rounded-xl border border-border/50 bg-card p-4 transition-all duration-200 hover:border-border hover:bg-accent/30"
            >
              <button
                onClick={() => router.push(`/chat/${conv.id}`)}
                className="flex flex-1 items-center gap-4 text-left"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400">
                  <MessageSquare className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-medium truncate">{conv.title}</div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                    <span>{conv.messageCount || 0} messages</span>
                    {conv.lastMessageAt && (
                      <>
                        <span>&middot;</span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {new Date(conv.lastMessageAt).toLocaleDateString()}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </button>
              <button
                onClick={() => {
                  if (confirm('Delete this conversation?')) deleteConversation.mutate(conv.id);
                }}
                className="ml-2 rounded-lg p-2 text-muted-foreground/0 group-hover:text-muted-foreground hover:!bg-destructive/10 hover:!text-destructive transition-all"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
