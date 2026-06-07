'use client';

import { useParams } from 'next/navigation';
import { ChatMessages } from '@/components/chat/chat-messages';
import { ChatInput } from '@/components/chat/chat-input';
import { useConversation } from '@/hooks/use-chat';

export default function ConversationPage() {
  const { conversationId } = useParams<{ conversationId: string }>();
  const { data: conversation, isLoading } = useConversation(conversationId);

  if (isLoading) {
    return <div className="flex h-full items-center justify-center text-muted-foreground">Loading...</div>;
  }

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-border px-4 py-3">
        <h2 className="font-medium">{conversation?.title || 'Chat'}</h2>
        <p className="text-xs text-muted-foreground">Model: {conversation?.model}</p>
      </div>

      <ChatMessages conversationId={conversationId} messages={conversation?.messages || []} />
      <ChatInput conversationId={conversationId} />
    </div>
  );
}
