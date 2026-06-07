import { Controller, Post, Get, Delete, Param, Body, Headers, Query, Res } from '@nestjs/common';
import { Response } from 'express';
import { SourceService } from './source.service';
import { CrawlerService } from '../crawler/crawler.service';
import { DocReportService } from './report.service';

@Controller('sources')
export class SourceController {
  constructor(
    private readonly sourceService: SourceService,
    private readonly crawlerService: CrawlerService,
    private readonly reportService: DocReportService,
  ) {}

  @Post()
  async create(
    @Headers('x-user-id') userId: string,
    @Body() body: { name: string; url: string; type: string; maxPages?: number; maxDepth?: number },
  ) {
    return this.sourceService.create(userId, body);
  }

  @Get()
  async list(@Headers('x-user-id') userId: string) {
    return this.sourceService.findByUser(userId);
  }

  @Get(':id')
  async get(@Param('id') id: string) {
    return this.sourceService.findById(id);
  }

  @Get(':id/summary')
  async getSummary(@Param('id') id: string) {
    return this.sourceService.getSourceSummary(id);
  }

  @Get(':id/seo')
  async getSeoData(@Param('id') id: string) {
    return this.sourceService.getSeoData(id);
  }

  @Get(':id/seo/summary')
  async getSeoSummary(@Param('id') id: string) {
    return this.sourceService.getSeoSummary(id);
  }

  @Get(':id/seo/keywords')
  async getKeywords(@Param('id') id: string, @Query('category') category?: string) {
    return this.sourceService.getKeywords(id, category);
  }

  @Get(':id/pages')
  async getPages(@Param('id') id: string) {
    return this.sourceService.getPages(id);
  }

  @Get(':id/pages/:pageId')
  async getPage(@Param('pageId') pageId: string) {
    return this.sourceService.getPage(pageId);
  }

  @Get(':id/chunks')
  async getChunks(
    @Param('id') id: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.sourceService.getChunks(id, limit ? parseInt(limit) : 50, offset ? parseInt(offset) : 0);
  }

  @Delete(':id')
  async delete(@Param('id') id: string) {
    await this.sourceService.delete(id);
    return { deleted: true };
  }

  @Post(':id/crawl')
  async crawl(@Param('id') id: string) {
    const source = await this.sourceService.findById(id);
    await this.crawlerService.startCrawl(source.id);
    return { message: 'Crawl job started', sourceId: source.id };
  }

  @Get(':id/report/preview')
  async reportPreview(@Param('id') id: string) {
    return this.reportService.generateReportData(id);
  }

  @Get(':id/report/pdf')
  async downloadReport(@Param('id') id: string, @Res() res: Response) {
    const source = await this.sourceService.findById(id);
    const buffer = await this.reportService.generateCrawlReport(id);
    const filename = `${source.name.replace(/[^a-zA-Z0-9]/g, '-')}-seo-report.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', buffer.length);
    res.send(buffer);
  }

  @Get(':id/crawl/stream')
  async crawlStream(@Param('id') id: string, @Res() res: Response) {
    const source = await this.sourceService.findById(id);

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.flushHeaders();

    let closed = false;
    res.on('close', () => { closed = true; });

    try {
      for await (const event of this.crawlerService.crawlWithProgress(source.id)) {
        if (closed) break;
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      }
    } catch (error) {
      if (!closed) {
        res.write(`data: ${JSON.stringify({ type: 'error', sourceId: id, message: (error as Error).message })}\n\n`);
      }
    }

    if (!closed) {
      res.write('data: [DONE]\n\n');
      res.end();
    }
  }
}
