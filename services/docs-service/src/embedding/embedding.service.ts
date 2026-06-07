import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Ollama } from 'ollama';
import { prisma } from '@easy-developer/db';
import { Prisma } from '@easy-developer/db';

@Injectable()
export class EmbeddingService {
  private readonly logger = new Logger(EmbeddingService.name);
  private client: Ollama;
  private readonly model: string;

  constructor(private readonly config: ConfigService) {
    this.client = new Ollama({
      host: this.config.get<string>('OLLAMA_BASE_URL', 'http://localhost:11434'),
    });
    this.model = this.config.get<string>('EMBEDDING_MODEL', 'bge-small-en-v1.5');
  }

  async embed(text: string): Promise<number[]> {
    const response = await this.client.embed({
      model: this.model,
      input: text,
    });
    return response.embeddings[0];
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    const response = await this.client.embed({
      model: this.model,
      input: texts,
    });
    return response.embeddings;
  }

  async embedSourceChunks(sourceId: string) {
    this.logger.log(`Generating embeddings for source ${sourceId}`);

    const chunks = await prisma.docChunk.findMany({
      where: { sourceId },
      select: { id: true, content: true },
    });

    const batchSize = 32;
    let processed = 0;

    for (let i = 0; i < chunks.length; i += batchSize) {
      const batch = chunks.slice(i, i + batchSize);
      const texts = batch.map((c) => c.content);

      try {
        const embeddings = await this.embedBatch(texts);

        for (let j = 0; j < batch.length; j++) {
          const embeddingStr = `[${embeddings[j].join(',')}]`;
          await prisma.$executeRaw`
            UPDATE doc_chunks
            SET embedding = ${embeddingStr}::vector
            WHERE id = ${batch[j].id}
          `;
        }

        processed += batch.length;
        this.logger.debug(`Embedded ${processed}/${chunks.length} chunks`);
      } catch (error) {
        this.logger.error(`Failed to embed batch starting at ${i}`, (error as Error).message);
      }
    }

    // Update tsvector for keyword search
    await prisma.$executeRaw`
      UPDATE doc_chunks
      SET search_vector = to_tsvector('english', content)
      WHERE source_id = ${sourceId}
    `;

    this.logger.log(`Embedding complete for source ${sourceId}: ${processed} chunks`);
  }
}
