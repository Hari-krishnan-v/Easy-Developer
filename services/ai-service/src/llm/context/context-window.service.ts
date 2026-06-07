import { Injectable } from '@nestjs/common';
import { TokenCounterService } from './token-counter.service';

interface ContextMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

@Injectable()
export class ContextWindowService {
  // Default context window sizes for common models
  private readonly modelContextSizes: Record<string, number> = {
    'deepseek-coder-v2-lite-instruct': 16384,
    'deepseek-coder-v2-instruct': 32768,
    'phi3.5': 8192,
    'mistral-nemo': 32768,
    'codellama': 16384,
    'llama3.1': 32768,
    'qwen2.5-coder': 32768,
  };

  constructor(private readonly tokenCounter: TokenCounterService) {}

  getContextSize(model: string): number {
    // Check exact match first, then prefix match
    if (this.modelContextSizes[model]) {
      return this.modelContextSizes[model];
    }
    for (const [key, value] of Object.entries(this.modelContextSizes)) {
      if (model.startsWith(key)) return value;
    }
    return 8192; // conservative default
  }

  /**
   * Trims messages to fit within context window, keeping:
   * 1. System prompt (always)
   * 2. Last N messages that fit
   * 3. Reserve space for response tokens
   */
  fitToContext(
    messages: ContextMessage[],
    model: string,
    reserveTokens = 1024,
  ): ContextMessage[] {
    const maxTokens = this.getContextSize(model) - reserveTokens;

    const systemMessages = messages.filter((m) => m.role === 'system');
    const nonSystemMessages = messages.filter((m) => m.role !== 'system');

    let usedTokens = this.tokenCounter.estimateMessagesTokens(systemMessages);

    // Add messages from most recent, working backwards
    const fittedNonSystem: ContextMessage[] = [];
    for (let i = nonSystemMessages.length - 1; i >= 0; i--) {
      const msgTokens =
        this.tokenCounter.estimateTokens(nonSystemMessages[i].content) + 4;
      if (usedTokens + msgTokens > maxTokens) break;
      usedTokens += msgTokens;
      fittedNonSystem.unshift(nonSystemMessages[i]);
    }

    return [...systemMessages, ...fittedNonSystem];
  }
}
