import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { prisma } from '@easy-developer/db';

@Injectable()
export class TrainingService {
  private readonly logger = new Logger(TrainingService.name);

  constructor(@InjectQueue('training') private readonly trainingQueue: Queue) {}

  async createJob(userId: string, data: { baseModel: string; epochs?: number; learningRate?: number; loraRank?: number; loraAlpha?: number }) {
    const job = await prisma.trainingJob.create({
      data: {
        userId, baseModel: data.baseModel,
        epochs: data.epochs || 3, learningRate: data.learningRate || 0.0002,
        loraRank: data.loraRank || 16, loraAlpha: data.loraAlpha || 32, status: 'pending',
      },
    });
    await this.trainingQueue.add('train', { jobId: job.id, ...data });
    return job;
  }

  async listJobs(userId: string) { return prisma.trainingJob.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } }); }

  async getJob(id: string) {
    const job = await prisma.trainingJob.findUnique({ where: { id } });
    if (!job) throw new NotFoundException('Training job not found');
    return job;
  }

  async deployModel(jobId: string) {
    const job = await this.getJob(jobId);
    if (job.status !== 'completed') throw new Error('Can only deploy completed training jobs');
    this.logger.log(`Deploying model from training job ${jobId}`);
    return { message: 'Model deployment initiated', jobId };
  }
}
