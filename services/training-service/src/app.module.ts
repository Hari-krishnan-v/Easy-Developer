import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { TrainingController } from './training.controller';
import { TrainingService } from './training.service';
import { HealthController } from './health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: { host: config.get('REDIS_HOST', 'localhost'), port: config.get('REDIS_PORT', 6379) },
      }),
    }),
    BullModule.registerQueue({ name: 'training' }),
  ],
  controllers: [TrainingController, HealthController],
  providers: [TrainingService],
})
export class AppModule {}
