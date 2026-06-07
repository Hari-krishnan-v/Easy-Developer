import { Module, forwardRef } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { CrawlerService } from './crawler.service';
import { CheerioCrawlStrategy } from './strategies/cheerio.strategy';
import { SourceModule } from '../source/source.module';
import { ChunkerModule } from '../chunker/chunker.module';
import { EmbeddingModule } from '../embedding/embedding.module';

@Module({
  imports: [
    BullModule.registerQueue({ name: 'crawl' }),
    forwardRef(() => SourceModule),
    ChunkerModule,
    EmbeddingModule,
  ],
  providers: [CrawlerService, CheerioCrawlStrategy],
  exports: [CrawlerService],
})
export class CrawlerModule {}
