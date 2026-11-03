import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';

@Injectable()
export class OriginGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const method = String(request?.method ?? 'GET').toUpperCase();

    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
      return true;
    }

    const rawOrigin = request?.headers?.origin ?? request?.headers?.referer;
    if (!rawOrigin) {
      // Non-browser or same-origin requests may not include an Origin header.
      return true;
    }

    let origin: string;
    try {
      origin = new URL(String(rawOrigin)).origin;
    } catch {
      throw new ForbiddenException('Origin not allowed');
    }

    const allowedOrigins = (process.env.CORS_ORIGIN ?? 'http://localhost:3000')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);

    if (!allowedOrigins.includes(origin)) {
      throw new ForbiddenException('Origin not allowed');
    }

    return true;
  }
}