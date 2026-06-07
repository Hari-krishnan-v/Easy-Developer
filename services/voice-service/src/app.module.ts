import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { VoiceGateway } from './voice.gateway';
import { VoiceController } from './voice.controller';
import { SttService } from './stt.service';
import { TtsService } from './tts.service';
import { HealthController } from './health.controller';
import { AgentBrainModule } from './agent/agent-brain.module';
import { SystemControlModule } from './system-control/system-control.module';
import { CodeWatcherModule } from './code-watcher/code-watcher.module';
import { ProactiveModule } from './proactive/proactive.module';
import { SecurityModule } from './security/security.module';
import { WsAuthGuard } from './guards/ws-auth.guard';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    AgentBrainModule,
    SystemControlModule,
    CodeWatcherModule,
    ProactiveModule,
    SecurityModule,
  ],
  controllers: [HealthController, VoiceController],
  providers: [VoiceGateway, SttService, TtsService, WsAuthGuard],
})
export class AppModule {}
