import { Injectable, Logger } from '@nestjs/common';
import { prisma } from '@easy-developer/db';
import { EmbeddingService } from '../embedding/embedding.service';

interface SearchResult {
  id: string;
  content: string;
  title: string | null;
  pageUrl: string;
  sourceId: string;
  score: number;
}

@Injectable()
export class VectorSearchService {
  private readonly logger = new Logger(VectorSearchService.name);

  constructor(private readonly embedding: EmbeddingService) {}

  async semanticSearch(
    query: string,
    sourceIds?: string[],
    limit = 10,
  ): Promise<SearchResult[]> {
    const queryEmbedding = await this.embedding.embed(query);
    const embeddingStr = `[${queryEmbedding.join(',')}]`;

    let results: any[];

    if (sourceIds?.length) {
      results = await prisma.$queryRaw`
        SELECT id, content, title, page_url as "pageUrl", source_id as "sourceId",
               1 - (embedding <=> ${embeddingStr}::vector) AS score
        FROM doc_chunks
        WHERE embedding IS NOT NULL AND source_id = ANY(${sourceIds})
        ORDER BY embedding <=> ${embeddingStr}::vector
        LIMIT ${limit}
      `;
    } else {
      results = await prisma.$queryRaw`
        SELECT id, content, title, page_url as "pageUrl", source_id as "sourceId",
               1 - (embedding <=> ${embeddingStr}::vector) AS score
        FROM doc_chunks
        WHERE embedding IS NOT NULL
        ORDER BY embedding <=> ${embeddingStr}::vector
        LIMIT ${limit}
      `;
    }

    return results;
  }

  async keywordSearch(
    query: string,
    sourceIds?: string[],
    limit = 10,
  ): Promise<SearchResult[]> {
    let results: any[];

    if (sourceIds?.length) {
      results = await prisma.$queryRaw`
        SELECT id, content, title, page_url as "pageUrl", source_id as "sourceId",
               ts_rank(search_vector, plainto_tsquery('english', ${query})) AS score
        FROM doc_chunks
        WHERE search_vector @@ plainto_tsquery('english', ${query})
          AND source_id = ANY(${sourceIds})
        ORDER BY score DESC
        LIMIT ${limit}
      `;
    } else {
      results = await prisma.$queryRaw`
        SELECT id, content, title, page_url as "pageUrl", source_id as "sourceId",
               ts_rank(search_vector, plainto_tsquery('english', ${query})) AS score
        FROM doc_chunks
        WHERE search_vector @@ plainto_tsquery('english', ${query})
        ORDER BY score DESC
        LIMIT ${limit}
      `;
    }

    return results;
  }

  async hybridSearch(
    query: string,
    sourceIds?: string[],
    limit = 5,
  ): Promise<SearchResult[]> {
    const [semanticResults, keywordResults] = await Promise.all([
      this.semanticSearch(query, sourceIds, limit * 4),
      this.keywordSearch(query, sourceIds, limit * 4),
    ]);

    // Reciprocal Rank Fusion
    const k = 60;
    const scores = new Map<string, { score: number; item: SearchResult }>();

    semanticResults.forEach((item, index) => {
      const rrfScore = 1 / (k + index + 1);
      scores.set(item.id, { score: rrfScore, item });
    });

    keywordResults.forEach((item, index) => {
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
      .slice(0, limit)
      .map((entry) => ({ ...entry.item, score: entry.score }));
  }
}
