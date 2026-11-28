import { Injectable, CanActivate, ExecutionContext, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthService } from '../auth.service';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { AuthenticatedRequest } from '../auth.types';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
    private readonly prisma?: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.extractToken(request);
    if (!token) throw new UnauthorizedException('Unauthenticated');
    const payload = this.auth.verifyAccessToken(token);
    if (!payload) throw new UnauthorizedException('Invalid token');

    if (this.prisma && payload.sub) {
      const user = await this.prisma.user.findFirst({
        where: { id: payload.sub, isActive: true, deletedAt: null },
        select: { id: true, mustChangePassword: true, platformRole: { select: { scope: true } } },
      });
      if (!user) throw new UnauthorizedException('Inactive user');
      if (user.mustChangePassword) throw new ForbiddenException('PASSWORD_CHANGE_REQUIRED');
      if (payload.orgId === null && (!user.platformRole || user.platformRole.scope !== 'PLATFORM')) {
        throw new UnauthorizedException('Inactive platform role');
      }
    }

    if (this.prisma && payload.sid) {
      const session = await this.prisma.session.findFirst({
        where: { id: payload.sid, userId: payload.sub, revokedAt: null, expiresAt: { gt: new Date() } },
        select: { id: true },
      });
      if (!session) throw new UnauthorizedException('Session revoked or expired');
    }

    // Revalidate that the token's organization membership is still active.
    // This prevents revoked/deactivated memberships from continuing to use a
    // valid but stale access token.
    if (this.prisma && payload.sub && payload.orgId) {
      const membership = await this.prisma.organizationMembership.findFirst({
        where: {
          userId: payload.sub,
          organizationId: payload.orgId,
          isActive: true,
          organization: { status: 'ACTIVE' },
        },
      });
      if (!membership) throw new UnauthorizedException('Inactive organization membership');
    }

    request.user = payload;
    return true;
  }

  private extractToken(req: AuthenticatedRequest): string | undefined {
    const cookie = req.headers?.cookie;
    if (cookie) {
      const match = cookie.split(';').map((c: string) => c.trim()).find((c: string) => c.startsWith('access_token='));
      if (match) return decodeURIComponent(match.slice('access_token='.length));
    }
    const auth = req.headers?.authorization;
    if (typeof auth === 'string' && auth.startsWith('Bearer ')) return auth.slice(7);
    return undefined;
  }
}

