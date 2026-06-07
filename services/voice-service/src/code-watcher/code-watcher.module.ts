import { Module } from '@nestjs/common';
import { CodeWatcherService } from './code-watcher.service';

@Module({
  providers: [CodeWatcherService],
  exports: [CodeWatcherService],
})
export class CodeWatcherModule {}
