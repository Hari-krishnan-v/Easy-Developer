import { Module } from '@nestjs/common';
import { SystemControlService } from './system-control.service';
import { SecurityModule } from '../security/security.module';

@Module({
  imports: [SecurityModule],
  providers: [SystemControlService],
  exports: [SystemControlService],
})
export class SystemControlModule {}
