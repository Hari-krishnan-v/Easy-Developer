import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScanModule } from './scan/scan.module';
import { EngineModule } from './engine/engine.module';
import { HealthController } from './health.controller';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), ScanModule, EngineModule],
  controllers: [HealthController],
})
export class AppModule {}
