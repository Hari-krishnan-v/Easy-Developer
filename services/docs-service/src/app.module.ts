import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { SourceModule } from './source/source.module';
import { CrawlerModule } from './crawler/crawler.module';
import { ChunkerModule } from './chunker/chunker.module';
import { EmbeddingModule } from './embedding/embedding.module';
import { VectorModule } from './vector/vector.module';
import { HealthController } from './health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: {
          host: config.get<string>('REDIS_HOST', 'localhost'),
          port: config.get<number>('REDIS_PORT', 6379),
        },
      }),
    }),
    SourceModule,
    CrawlerModule,
    ChunkerModule,
    EmbeddingModule,
    VectorModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
