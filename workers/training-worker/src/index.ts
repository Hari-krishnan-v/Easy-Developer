import { Worker } from 'bullmq';
import IORedis from 'ioredis';

const connection = new IORedis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  maxRetriesPerRequest: null,
});

const worker = new Worker(
  'training',
  async (job) => {
    console.log(`Processing training job ${job.id}`, job.data);

    const trainingServiceUrl = process.env.TRAINING_SERVICE_URL || 'http://localhost:4008';

    const response = await fetch(`${trainingServiceUrl}/api/internal/train`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(job.data),
    });

    if (!response.ok) {
      throw new Error(`Training failed: ${response.statusText}`);
    }

    return await response.json();
  },
  { connection, concurrency: 1 },
);

worker.on('completed', (job) => {
  console.log(`Training job ${job.id} completed`);
});

worker.on('failed', (job, err) => {
  console.error(`Training job ${job?.id} failed:`, err.message);
});

console.log('Training worker started');
