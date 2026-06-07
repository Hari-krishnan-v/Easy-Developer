import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ReportController } from './report.controller';
import { ReportService } from './report.service';
import { HealthController } from './health.controller';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true })],
  controllers: [ReportController, HealthController],
  providers: [ReportService],
})
export class AppModule {}
