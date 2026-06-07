import { Module } from '@nestjs/common';
import { AgentBrainService } from './agent-brain.service';
import { SystemControlModule } from '../system-control/system-control.module';
import { SecurityModule } from '../security/security.module';

@Module({
  imports: [SystemControlModule, SecurityModule],
  providers: [AgentBrainService],
  exports: [AgentBrainService],
})
export class AgentBrainModule {}
