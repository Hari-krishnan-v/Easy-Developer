import { Worker } from 'bullmq';
import IORedis from 'ioredis';
import { Ollama } from 'ollama';
import { PrismaClient } from '@easy-developer/db';

const connection = new IORedis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  maxRetriesPerRequest: null,
});

const prisma = new PrismaClient();
const ollama = new Ollama({
  host: process.env.OLLAMA_BASE_URL || 'http://localhost:11434',
});

const EMBEDDING_MODEL = process.env.EMBEDDING_MODEL || 'nomic-embed-text';
const BATCH_SIZE = 32;

const worker = new Worker(
  'embedding',
  async (job) => {
    const { sourceId } = job.data;
    console.log(`Generating embeddings for source ${sourceId}`);

    const chunks = await prisma.docChunk.findMany({
      where: { sourceId },
      select: { id: true, content: true },
    });

    let processed = 0;

    for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
      const batch = chunks.slice(i, i + BATCH_SIZE);
      const texts = batch.map((c) => c.content);

      const response = await ollama.embed({
        model: EMBEDDING_MODEL,
        input: texts,
      });

      for (let j = 0; j < batch.length; j++) {
        const embeddingStr = `[${response.embeddings[j].join(',')}]`;
        await prisma.$executeRawUnsafe(
          `UPDATE doc_chunks SET embedding = $1::vector WHERE id = $2`,
          embeddingStr,
          batch[j].id,
        );
      }

      processed += batch.length;
      await job.updateProgress(Math.round((processed / chunks.length) * 100));
    }

    // Update tsvector
    await prisma.$executeRawUnsafe(
      `UPDATE doc_chunks SET search_vector = to_tsvector('english', content) WHERE source_id = $1`,
      sourceId,
    );

    console.log(`Embedding complete: ${processed} chunks for source ${sourceId}`);
    return { processed };
  },
  { connection, concurrency: 1 },
);

worker.on('completed', (job) => {
  console.log(`Embedding job ${job.id} completed`);
});

worker.on('failed', (job, err) => {
  console.error(`Embedding job ${job?.id} failed:`, err.message);
});

console.log('Embedding worker started');
