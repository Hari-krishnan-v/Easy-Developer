import { Injectable } from '@nestjs/common';

interface ChunkOptions {
  maxTokens: number;
  overlap: number;
  title?: string;
}

interface Chunk {
  content: string;
  title?: string;
  tokenCount: number;
}

@Injectable()
export class ChunkerService {
  chunkText(text: string, options: ChunkOptions): Chunk[] {
    const { maxTokens, overlap, title } = options;
    const chunks: Chunk[] = [];

    // Split into sentences
    const sentences = this.splitSentences(text);
    let currentChunk = '';
    let currentTokens = 0;

    for (const sentence of sentences) {
      const sentenceTokens = this.estimateTokens(sentence);

      if (currentTokens + sentenceTokens > maxTokens && currentChunk) {
        chunks.push({
          content: currentChunk.trim(),
          title,
          tokenCount: currentTokens,
        });

        // Overlap: keep last N tokens worth of content
        const overlapText = this.getOverlapText(currentChunk, overlap);
        currentChunk = overlapText + sentence;
        currentTokens = this.estimateTokens(currentChunk);
      } else {
        currentChunk += sentence;
        currentTokens += sentenceTokens;
      }
    }

    // Don't forget the last chunk
    if (currentChunk.trim()) {
      chunks.push({
        content: currentChunk.trim(),
        title,
        tokenCount: currentTokens,
      });
    }

    return chunks;
  }

  private splitSentences(text: string): string[] {
    // Split on sentence boundaries while keeping delimiters
    return text.match(/[^.!?\n]+[.!?\n]+|[^.!?\n]+$/g) || [text];
  }

  private getOverlapText(text: string, overlapTokens: number): string {
    const words = text.split(/\s+/);
    const overlapWords = Math.min(words.length, overlapTokens);
    return words.slice(-overlapWords).join(' ') + ' ';
  }

  private estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
  }
}
