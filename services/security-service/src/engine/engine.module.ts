import { Module } from '@nestjs/common';
import { SecurityEngineService } from './engine.service';

@Module({
  providers: [SecurityEngineService],
  exports: [SecurityEngineService],
})
export class EngineModule {}
