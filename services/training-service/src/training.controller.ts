import { Controller, Post, Get, Param, Body, Headers } from '@nestjs/common';
import { TrainingService } from './training.service';

@Controller('training/jobs')
export class TrainingController {
  constructor(private readonly trainingService: TrainingService) {}

  @Post()
  async create(@Headers('x-user-id') userId: string, @Body() body: { baseModel: string; epochs?: number; learningRate?: number; loraRank?: number; loraAlpha?: number }) {
    return this.trainingService.createJob(userId, body);
  }

  @Get()
  async list(@Headers('x-user-id') userId: string) { return this.trainingService.listJobs(userId); }

  @Get(':id')
  async get(@Param('id') id: string) { return this.trainingService.getJob(id); }

  @Post(':id/deploy')
  async deploy(@Param('id') id: string) { return this.trainingService.deployModel(id); }
}
