import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class VoiceChatService {
  private readonly logger = new Logger(VoiceChatService.name);
  private readonly ollamaUrl: string;
  private readonly model: string;

  constructor(private readonly config: ConfigService) {
    this.ollamaUrl = this.config.get<string>('OLLAMA_BASE_URL', 'http://localhost:11434');
    this.model = this.config.get<string>('GENERAL_MODEL', 'qwen2.5-coder:1.5b');
  }

  async processVoiceInput(
    userId: string,
    text: string,
    conversationId?: string,
  ): Promise<{ reply: string; conversationId?: string }> {
    this.logger.log(`Voice input from ${userId}: "${text.substring(0, 100)}..."`);

    try {
      const response = await fetch(`${this.ollamaUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.model,
          stream: false,
          messages: [
            {
              role: 'system',
              content:
                'You are a helpful voice assistant for a developer platform. ' +
                'Keep responses concise and conversational since they will be spoken aloud. ' +
                'Limit responses to 2-3 sentences unless the user asks for detail. ' +
                'You can help with coding questions, debugging, and general development topics.',
            },
            { role: 'user', content: text },
          ],
        }),
      });

      if (!response.ok) {
        throw new Error(`Ollama returned ${response.status}`);
      }

      const data: any = await response.json();
      const reply = data.message?.content || 'Sorry, I could not generate a response.';

      return { reply, conversationId };
    } catch (err) {
      this.logger.error('Voice chat LLM error:', err);
      return {
        reply: 'I\'m having trouble connecting to the AI model. Please make sure Ollama is running.',
        conversationId,
      };
    }
  }
}
