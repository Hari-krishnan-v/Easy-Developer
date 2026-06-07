import { Injectable, Logger } from '@nestjs/common';
import { prisma } from '@easy-developer/db';
import { LlmService } from '../llm/llm.service';
import { PromptTemplateService } from '../llm/prompt/prompt-template.service';
import { Prisma } from '@easy-developer/db';

@Injectable()
export class RagService {
  private readonly logger = new Logger(RagService.name);

  constructor(
    private readonly llm: LlmService,
    private readonly promptTemplate: PromptTemplateService,
  ) {}

  async search(
    query: string,
    sourceIds?: string[],
    limit = 5,
  ): Promise<{ chunks: any[]; query: string; totalResults: number }> {
    // Generate embedding for query
    const queryEmbedding = await this.llm.embed(query);

    // Semantic search using pgvector
    const embeddingStr = `[${queryEmbedding.join(',')}]`;
    const sourceFilter = sourceIds?.length
      ? Prisma.sql`AND source_id IN (${Prisma.join(sourceIds)})`
      : Prisma.sql``;

    const semanticResults = await prisma.$queryRaw<
      { id: string; content: string; title: string; page_url: string; source_id: string; distance: number }[]
    >`
      SELECT id, content, title, page_url, source_id,
             embedding <=> ${embeddingStr}::vector AS distance
      FROM doc_chunks
      WHERE embedding IS NOT NULL ${sourceFilter}
      ORDER BY distance ASC
      LIMIT ${limit * 2}
    `;

    // Keyword search using tsvector
    const keywordResults = await prisma.$queryRaw<
      { id: string; content: string; title: string; page_url: string; source_id: string; rank: number }[]
    >`
      SELECT id, content, title, page_url, source_id,
             ts_rank(search_vector, plainto_tsquery('english', ${query})) AS rank
      FROM doc_chunks
      WHERE search_vector @@ plainto_tsquery('english', ${query}) ${sourceFilter}
      ORDER BY rank DESC
      LIMIT ${limit * 2}
    `;

    // Reciprocal Rank Fusion
    const fusedResults = this.reciprocalRankFusion(
      semanticResults.map((r) => ({ ...r, score: 1 - r.distance })),
      keywordResults.map((r) => ({ ...r, score: r.rank })),
      60,
    );

    const topChunks = fusedResults.slice(0, limit);

    return {
      chunks: topChunks,
      query,
      totalResults: fusedResults.length,
    };
  }

  async queryWithContext(query: string, sourceIds?: string[]): Promise<string> {
    const { chunks } = await this.search(query, sourceIds);

    if (chunks.length === 0) {
      return 'No relevant documentation found for your query.';
    }

    const prompt = this.promptTemplate.render('rag-query', {
      chunks,
      query,
    });

    return this.llm.chat([{ role: 'user', content: prompt }]);
  }

  private reciprocalRankFusion(
    list1: { id: string; score: number; [key: string]: any }[],
    list2: { id: string; score: number; [key: string]: any }[],
    k: number,
  ) {
    const scores = new Map<string, { score: number; item: any }>();

    list1.forEach((item, index) => {
      const rrfScore = 1 / (k + index + 1);
      scores.set(item.id, { score: rrfScore, item });
    });

    list2.forEach((item, index) => {
      const rrfScore = 1 / (k + index + 1);
      const existing = scores.get(item.id);
      if (existing) {
        existing.score += rrfScore;
      } else {
        scores.set(item.id, { score: rrfScore, item });
      }
    });

    return Array.from(scores.values())
      .sort((a, b) => b.score - a.score)
      .map((entry) => ({ ...entry.item, fusedScore: entry.score }));
  }
}
