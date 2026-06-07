import { Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@easy-developer/db';
import { LlmService } from '../llm/llm.service';
import { ContextWindowService } from '../llm/context/context-window.service';
import { TokenCounterService } from '../llm/context/token-counter.service';
import { PromptTemplateService } from '../llm/prompt/prompt-template.service';
import { LlmMessage } from '../llm/llm-provider.interface';

@Injectable()
export class ChatService {
  constructor(
    private readonly llm: LlmService,
    private readonly contextWindow: ContextWindowService,
    private readonly tokenCounter: TokenCounterService,
    private readonly promptTemplate: PromptTemplateService,
  ) {}

  async createConversation(userId: string, title?: string, model?: string) {
    return prisma.conversation.create({
      data: {
        userId,
        title: title || 'New Conversation',
        model: model || this.llm.defaultCodeModel,
      },
    });
  }

  async getConversation(id: string): Promise<any> {
    const conversation = await prisma.conversation.findUnique({
      where: { id },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    return conversation;
  }

  async listConversations(userId: string, limit = 50, offset = 0) {
    const [conversations, total] = await Promise.all([
      prisma.conversation.findMany({
        where: { userId },
        orderBy: { updatedAt: 'desc' },
        take: limit,
        skip: offset,
        select: {
          id: true,
          title: true,
          model: true,
          messageCount: true,
          lastMessageAt: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      prisma.conversation.count({ where: { userId } }),
    ]);

    return { conversations, total };
  }

  async deleteConversation(id: string) {
    await prisma.conversation.delete({ where: { id } });
  }

  async *sendMessage(
    conversationId: string,
    content: string,
    systemPrompt?: string,
  ): AsyncGenerator<{ type: string; content?: string; messageId?: string }> {
    const conversation = await this.getConversation(conversationId);

    // Save user message
    const userMessage = await prisma.message.create({
      data: {
        conversationId,
        role: 'user',
        content,
        tokenCount: this.tokenCounter.estimateTokens(content),
      },
    });

    // Build messages for LLM
    const systemContent = systemPrompt ||
      conversation.systemPrompt ||
      this.promptTemplate.render('chat-system', {});

    const llmMessages: LlmMessage[] = [
      { role: 'system', content: systemContent },
    ];

    // Add conversation history
    for (const msg of conversation.messages) {
      if (msg.role === 'user' || msg.role === 'assistant') {
        llmMessages.push({
          role: msg.role as 'user' | 'assistant',
          content: msg.content,
        });
      }
    }

    // Add current message
    llmMessages.push({ role: 'user', content });

    // Fit to context window
    const fittedMessages = this.contextWindow.fitToContext(
      llmMessages,
      conversation.model,
    );

    // Stream response
    const startTime = Date.now();
    let fullResponse = '';

    for await (const chunk of this.llm.chatStream(
      fittedMessages,
      conversation.model,
    )) {
      fullResponse += chunk.content;
      yield { type: 'text', content: chunk.content };
    }

    const latencyMs = Date.now() - startTime;

    // Save assistant message
    const assistantMessage = await prisma.message.create({
      data: {
        conversationId,
        role: 'assistant',
        content: fullResponse,
        model: conversation.model,
        tokenCount: this.tokenCounter.estimateTokens(fullResponse),
        latencyMs,
      },
    });

    // Update conversation
    await prisma.conversation.update({
      where: { id: conversationId },
      data: {
        messageCount: { increment: 2 },
        lastMessageAt: new Date(),
        updatedAt: new Date(),
      },
    });

    yield { type: 'done', messageId: assistantMessage.id };
  }
}
