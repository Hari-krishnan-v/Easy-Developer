import { Module, forwardRef } from '@nestjs/common';
import { SourceController } from './source.controller';
import { SourceService } from './source.service';
import { DocReportService } from './report.service';
import { CrawlerModule } from '../crawler/crawler.module';

@Module({
  imports: [forwardRef(() => CrawlerModule)],
  controllers: [SourceController],
  providers: [SourceService, DocReportService],
  exports: [SourceService],
})
export class SourceModule {}
