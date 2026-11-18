import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from './decorators/public.decorator';

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest();
    const path: string = request?.path ?? '';
    if (path.startsWith('/platform')) return true;
    // Platform reports are separately protected by PlatformGuard and require a platform permission.
    if (path === '/reports/platform') return true;
    if (path.startsWith('/auth') || path === '/' || path.startsWith('/health')) {
      return true;
    }

    const user = request?.user as { orgId?: string | null } | undefined;
    if ((path.startsWith('/subscriptions') || path.startsWith('/plans')) && user?.orgId === null) return true;
    return !!user?.orgId;
  }
}
