import { Controller, Post, Get, Param, Body, Headers } from '@nestjs/common';
import { ScanService } from './scan.service';

@Controller('scans')
export class ScanController {
  constructor(private readonly scanService: ScanService) {}

  @Post()
  async create(@Headers('x-user-id') userId: string, @Body() body: { repoId: string }) {
    return this.scanService.createScan(userId, body.repoId);
  }

  @Get(':id')
  async get(@Param('id') id: string) { return this.scanService.getScan(id); }

  @Get(':id/findings')
  async getFindings(@Param('id') id: string) {
    const scan = await this.scanService.getScan(id);
    return scan?.findings || [];
  }
}
