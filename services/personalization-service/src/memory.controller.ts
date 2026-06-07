import { Controller, Get, Post, Delete, Param, Body, Headers } from '@nestjs/common';
import { MemoryService } from './memory.service';

@Controller('memory')
export class MemoryController {
  constructor(private readonly memoryService: MemoryService) {}

  @Get()
  async getAll(@Headers('x-user-id') userId: string) { return this.memoryService.getAll(userId); }

  @Post()
  async create(@Headers('x-user-id') userId: string, @Body() body: { content: string; category: string; importance?: number }) {
    return this.memoryService.create(userId, body);
  }

  @Delete(':id')
  async delete(@Param('id') id: string) { await this.memoryService.delete(id); return { deleted: true }; }
}
