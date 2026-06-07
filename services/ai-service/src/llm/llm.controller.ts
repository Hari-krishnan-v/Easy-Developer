import { Controller, Get } from '@nestjs/common';
import { LlmService } from './llm.service';

@Controller('llm')
export class LlmController {
  constructor(private readonly llmService: LlmService) {}

  @Get('models')
  async listModels() {
    const models = await this.llmService.listModels();
    return { success: true, message: 'Models retrieved', data: models };
  }

  @Get('status')
  async status() {
    const available = await this.llmService.isAvailable();
    return { success: true, data: { available } };
  }
}
