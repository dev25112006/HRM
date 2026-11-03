import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { config as loadEnv } from 'dotenv';
import { resolve } from 'node:path';
import { AppModule } from './app.module';
import { validateEnv } from './config/env.validation';

loadEnv({ path: resolve(process.cwd(), '..', '..', '.env') });

async function bootstrap() {
  validateEnv(process.env);

  const app = await NestFactory.create(AppModule, { cors: false });

  const corsOrigin = process.env.CORS_ORIGIN ?? 'http://localhost:3000';
  // When credentials are enabled, the origin must be a specific domain (not '*')
  // Ensure the origin is properly formatted for CORS with credentials
  const allowedOrigins = corsOrigin.split(',').map((o) => o.trim()).filter((o) => o.length > 0);
  // If no CORS_ORIGIN is set, default to localhost for development
  const defaultOrigin = 'http://localhost:3000';
  const effectiveOrigin = allowedOrigins.length > 0 ? allowedOrigins[0] : defaultOrigin;

  app.enableCors({
    origin: (origin: string | undefined, callback: (err: any, allowed?: string) => void) => {
      // Allow the configured origin or requests without an origin (like mobile apps)
      if (!origin || allowedOrigins.includes(origin) || origin.startsWith('http://localhost') || origin.startsWith('http://127.0.0.1')) {
        callback(null, effectiveOrigin);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const port = Number(process.env.API_PORT ?? 4000);
  await app.listen(port, process.env.API_HOST ?? '0.0.0.0');
  console.log(`HRM API listening on port ${port}`);
}

void bootstrap();
