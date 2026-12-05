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
    if (!payload?.sid) throw new UnauthorizedException('Invalid session token');

    if (this.prisma && payload.sub) {
      // Resolve account, session, and current tenant membership/role in one
      // relational query. These checks run for every protected API request;
      // serial round trips here dominate latency with a remote Postgres DB.
      const now = new Date();
      const activeMembership = {
        organizationId: payload.orgId ?? undefined,
        isActive: true,
        accountAccessStatus: 'ACTIVE' as const,
        organization: { status: 'ACTIVE' as const },
      };
      const user = await this.prisma.user.findFirst({
        where: {
          id: payload.sub,
          isActive: true,
          deletedAt: null,
          sessions: { some: { id: payload.sid, revokedAt: null, expiresAt: { gt: now } } },
          ...(payload.orgId ? { memberships: { some: activeMembership } } : {}),
        },
        select: {
          id: true,
          mustChangePassword: true,
          platformRole: {
            select: {
              key: true,
              scope: true,
              permissions: { select: { permission: { select: { key: true } } } },
            },
          },
          memberships: {
            where: activeMembership,
            take: payload.orgId ? 1 : 0,
            select: {
              role: {
                select: {
                  key: true,
                  scope: true,
                  permissions: { select: { permission: { select: { key: true } } } },
                },
              },
            },
          },
        },
      });

      if (!user) {
        // Keep useful failure reasons on invalid sessions. This branch is cold;
        // the successful request path above performs a single database query.
        const account = await this.prisma.user.findFirst({
          where: { id: payload.sub, isActive: true, deletedAt: null },
          select: { id: true, mustChangePassword: true },
        });
        if (!account) throw new UnauthorizedException('Inactive user');
        if (account.mustChangePassword) throw new ForbiddenException('PASSWORD_CHANGE_REQUIRED');
        const session = await this.prisma.session.findFirst({
          where: { id: payload.sid, userId: payload.sub, revokedAt: null, expiresAt: { gt: now } },
          select: { id: true },
        });
        if (!session) throw new UnauthorizedException('Session revoked or expired');
        if (payload.orgId) {
          const blocked = await this.prisma.organizationMembership.findFirst({
            where: { userId: payload.sub, organizationId: payload.orgId, accountAccessStatus: 'BLOCKED' },
            select: { id: true },
          });
          if (blocked) throw new UnauthorizedException('ACCOUNT_BLOCKED');
        }
        throw new UnauthorizedException(payload.orgId ? 'Inactive organization membership' : 'Inactive platform role');
      }

      if (user.mustChangePassword) throw new ForbiddenException('PASSWORD_CHANGE_REQUIRED');
      if (payload.orgId === null && (!user.platformRole || user.platformRole.scope !== 'PLATFORM')) {
        throw new UnauthorizedException('Inactive platform role');
      }
      if (payload.orgId === null && user.platformRole) {
        // Platform endpoints using role/permission metadata must not rely on
        // stale grants from an access token after the platform role changes.
        payload.role = user.platformRole.key;
        payload.permissions = user.platformRole.permissions.map(({ permission }) => permission.key);
      }
      if (payload.orgId) {
        const membership = user.memberships?.[0];
        if (!membership) throw new UnauthorizedException('Inactive organization membership');
        if (membership.role && membership.role.scope !== 'ORGANIZATION') {
          throw new UnauthorizedException('Invalid organization role');
        }
        // Resolve current grants on every request, alongside session/account
        // checks, so revoked permissions do not survive in an access token.
        payload.role = membership.role?.key ?? null;
        payload.permissions = membership.role?.permissions.map(({ permission }) => permission.key).filter((key) => !key.startsWith('platform.')) ?? [];
      }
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

