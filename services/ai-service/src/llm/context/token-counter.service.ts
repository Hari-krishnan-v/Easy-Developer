import { Injectable } from '@nestjs/common';

@Injectable()
export class TokenCounterService {
  /**
   * Rough token estimation: ~4 chars per token for English text.
   * For accurate counting, use tiktoken when available.
   */
  estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
  }

  estimateMessagesTokens(
    messages: { role: string; content: string }[],
  ): number {
    let total = 0;
    for (const msg of messages) {
      // 4 tokens overhead per message (role, formatting)
      total += 4 + this.estimateTokens(msg.content);
    }
    // 2 tokens for priming
    total += 2;
    return total;
  }
}
