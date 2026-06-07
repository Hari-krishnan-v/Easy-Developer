import { Controller, Post, Get, Param, Body, Headers, Res } from '@nestjs/common';
import { Response } from 'express';
import { ReportService } from './report.service';

@Controller('reports')
export class ReportController {
  constructor(private readonly reportService: ReportService) {}

  @Post()
  async create(
    @Headers('x-user-id') userId: string,
    @Body() body: { type: string; repoId?: string; scanId?: string; title: string },
  ) {
    return this.reportService.createReport(userId, body);
  }

  @Get(':id')
  async get(@Param('id') id: string) { return this.reportService.getReport(id); }

  @Get(':id/download')
  async download(@Param('id') id: string, @Res() res: Response) {
    const { buffer, filename } = await this.reportService.downloadReport(id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  }
}
