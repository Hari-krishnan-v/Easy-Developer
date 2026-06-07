import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin: true, credentials: true });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.setGlobalPrefix('api');
  const port = app.get(ConfigService).get<number>('REPORT_SERVICE_PORT', 4005);
  await app.listen(port);
  console.log(`Report Service running on http://localhost:${port}`);
}
bootstrap();
