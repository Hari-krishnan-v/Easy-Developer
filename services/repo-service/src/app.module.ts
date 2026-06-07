import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { UploadModule } from './upload/upload.module';
import { ParserModule } from './parser/parser.module';
import { AnalyzerModule } from './analyzer/analyzer.module';
import { HealthController } from './health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: {
          host: config.get('REDIS_HOST', 'localhost'),
          port: config.get('REDIS_PORT', 6379),
        },
      }),
    }),
    UploadModule,
    ParserModule,
    AnalyzerModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
