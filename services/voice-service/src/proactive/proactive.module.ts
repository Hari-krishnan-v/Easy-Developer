import { Module } from '@nestjs/common';
import { ProactiveEngineService } from './proactive-engine.service';
import { ExternalDataService } from './external-data.service';

@Module({
  providers: [ProactiveEngineService, ExternalDataService],
  exports: [ProactiveEngineService, ExternalDataService],
})
export class ProactiveModule {}
