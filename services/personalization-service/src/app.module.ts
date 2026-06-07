import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PreferenceController } from './preference.controller';
import { PreferenceService } from './preference.service';
import { MemoryController } from './memory.controller';
import { MemoryService } from './memory.service';
import { HealthController } from './health.controller';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true })],
  controllers: [PreferenceController, MemoryController, HealthController],
  providers: [PreferenceService, MemoryService],
})
export class AppModule {}
