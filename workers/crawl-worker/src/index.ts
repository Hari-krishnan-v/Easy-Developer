import { Worker } from 'bullmq';
import IORedis from 'ioredis';

const connection = new IORedis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  maxRetriesPerRequest: null,
});

const worker = new Worker(
  'crawl',
  async (job) => {
    console.log(`Processing crawl job ${job.id}`, job.data);

    // The actual crawl logic is in docs-service/crawler.service.ts
    // This worker delegates to the docs service via HTTP
    const docsServiceUrl = process.env.DOCS_SERVICE_URL || 'http://localhost:4002';

    const response = await fetch(`${docsServiceUrl}/api/internal/crawl`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(job.data),
    });

    if (!response.ok) {
      throw new Error(`Crawl failed: ${response.statusText}`);
    }

    return await response.json();
  },
  { connection, concurrency: 2 },
);

worker.on('completed', (job) => {
  console.log(`Crawl job ${job.id} completed`);
});

worker.on('failed', (job, err) => {
  console.error(`Crawl job ${job?.id} failed:`, err.message);
});

console.log('Crawl worker started');
