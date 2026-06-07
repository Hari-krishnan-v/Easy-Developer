import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Audio payloads can be large (up to 15s × 16kHz × 2 bytes × base64 ≈ 640KB)
  // Set body limit via the underlying Express adapter
  const httpAdapter = app.getHttpAdapter();
  const expressInstance = httpAdapter.getInstance();
  // Express 5 includes json() and urlencoded() as built-in middleware
  const expressMod = require(require.resolve('express', { paths: [require.resolve('@nestjs/platform-express')] }));
  expressInstance.use(expressMod.json({ limit: '5mb' }));
  expressInstance.use(expressMod.urlencoded({ extended: true, limit: '5mb' }));
  const configService = app.get(ConfigService);

  // Security headers
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        connectSrc: ["'self'", 'ws:', 'wss:', 'http://localhost:*'],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  }));

  // CORS with explicit origins
  const allowedOrigins = configService.get<string>('ALLOWED_ORIGINS', 'http://localhost:3000')
    .split(',')
    .map(o => o.trim());

  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-user-id'],
  });

  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.setGlobalPrefix('api');

  const port = configService.get<number>('VOICE_SERVICE_PORT', 4007);
  await app.listen(port);
  console.log(`Voice Service running on http://localhost:${port}`);
}
bootstrap();
