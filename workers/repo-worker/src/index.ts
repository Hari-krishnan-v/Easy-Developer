import { Worker } from 'bullmq';
import IORedis from 'ioredis';

const connection = new IORedis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  maxRetriesPerRequest: null,
});

const worker = new Worker(
  'repo-analysis',
  async (job) => {
    console.log(`Processing repo analysis job ${job.id}`, job.data);

    const repoServiceUrl = process.env.REPO_SERVICE_URL || 'http://localhost:4003';

    const response = await fetch(`${repoServiceUrl}/api/internal/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(job.data),
    });

    if (!response.ok) {
      throw new Error(`Repo analysis failed: ${response.statusText}`);
    }

    return await response.json();
  },
  { connection, concurrency: 1 },
);

worker.on('completed', (job) => {
  console.log(`Repo analysis job ${job.id} completed`);
});

worker.on('failed', (job, err) => {
  console.error(`Repo analysis job ${job?.id} failed:`, err.message);
});

console.log('Repo analysis worker started');
