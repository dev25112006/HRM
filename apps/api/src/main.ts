import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { config as loadEnv } from 'dotenv';
import compression from 'compression';
import { resolve } from 'node:path';
import { AppModule } from './app.module';
import { validateEnv } from './config/env.validation';

loadEnv({ path: resolve(process.cwd(), '..', '..', '.env') });

async function bootstrap() {
  validateEnv(process.env);

  const app = await NestFactory.create(AppModule, { cors: false, rawBody: true, bodyParser: false });
  app.enableShutdownHooks();

  const expressApp = app.getHttpAdapter().getInstance();
  expressApp.disable('x-powered-by');
  app.use((_request: unknown, response: { setHeader(name: string, value: string): void }, next: () => void) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('X-Frame-Options', 'DENY');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    response.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    if (process.env.NODE_ENV === 'production') {
      response.setHeader('Strict-Transport-Security', 'max-age=31536000');
    }
    next();
  });
  app.use(compression({ threshold: 1024 }));

  // Keep the framework's raw-body capture for signed payment webhooks while
  // defining small, explicit limits for JSON and form requests.
  const expressAdapter = app.getHttpAdapter();
  if (typeof expressAdapter.useBodyParser !== 'function') {
    throw new Error('The configured HTTP adapter must support explicit body parser limits.');
  }
  expressAdapter.useBodyParser('json', true, { limit: '100kb' });
  expressAdapter.useBodyParser('urlencoded', true, { extended: true, limit: '100kb', parameterLimit: 1000 });

  // validateEnv rejects the development fallback and non-HTTPS origins in
  // production, so this is always an explicit allowlist there.
  const corsOrigin = process.env.CORS_ORIGIN ?? 'http://localhost:3000';
  const allowedOrigins = corsOrigin.split(',').map((o) => o.trim()).filter((o) => o.length > 0);
  const allowLocalDevelopmentOrigin = process.env.NODE_ENV !== 'production';

  app.enableCors({
    origin: (origin: string | undefined, callback: (err: any, allowed?: string | boolean) => void) => {
      // Requests without an Origin header (for example, server-to-server calls)
      // do not need CORS headers. Local origins are only trusted outside production.
      if (!origin) {
        callback(null, false);
      } else if (
        allowedOrigins.includes(origin) ||
        (allowLocalDevelopmentOrigin && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))
      ) {
        callback(null, origin);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Payment-Timestamp', 'X-Payment-Signature'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // In the single-service Render deployment, PORT belongs to Next.js and the
  // API stays on its private loopback port behind the web server proxy.
  const port = Number(process.env.API_PORT ?? process.env.PORT ?? 4000);
  await app.listen(port, process.env.API_HOST ?? '0.0.0.0');
  console.log(`HRM API listening on port ${port}`);
}

void bootstrap();
