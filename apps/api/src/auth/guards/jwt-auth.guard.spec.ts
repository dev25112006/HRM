import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from './jwt-auth.guard';
import { signJwt, verifyJwt } from '../crypto';

const JWT_SECRET = 'test-secret';

describe('JwtAuthGuard', () => {
  function createContext(token?: string): ExecutionContext {
    const request: any = { headers: {} };
    if (token) {
      request.headers.cookie = `access_token=${token}`;
    }
    return {
      getHandler: () => jest.fn(),
      getClass: () => jest.fn(),
      switchToHttp: () => ({ getRequest: () => request }),
      _request: request,
    } as unknown as ExecutionContext;
  }

  function buildGuard(isPublic = false, prisma?: any) {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(isPublic),
    } as unknown as Reflector;
    const auth = {
      verifyAccessToken: (token: string) => verifyJwt(token, JWT_SECRET),
    } as any;
    return new JwtAuthGuard(reflector, auth, prisma);
  }

  it('bypasses authentication for public routes', async () => {
    const guard = buildGuard(true);
    const ctx = createContext(undefined);
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
  });

  it('authorizes a request with a valid access token', async () => {
    process.env.JWT_SECRET = JWT_SECRET;
    const prisma = {
      user: { findFirst: jest.fn().mockResolvedValue({ id: 'u', platformRole: null }) },
      organizationMembership: {
        findFirst: jest.fn().mockResolvedValue({ id: 'membership-1', isActive: true }),
      },
    };
    const guard = buildGuard(false, prisma);
    const ctx = createContext(
      signJwt({ sub: 'u', email: 'a@b.c', orgId: 'o', role: 'admin', permissions: [] }, JWT_SECRET, 60),
    );
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect((ctx as any)._request.user).toBeDefined();
    expect(prisma.organizationMembership.findFirst).toHaveBeenCalledWith({
      where: {
        userId: 'u',
        organizationId: 'o',
        isActive: true,
        organization: { status: 'ACTIVE' },
      },
    });
    expect(prisma.user.findFirst).toHaveBeenCalledWith({
      where: { id: 'u', isActive: true, deletedAt: null },
      select: {
        id: true,
        mustChangePassword: true,
        platformRole: { select: { scope: true } },
      },
    });
  });

  it('rejects a token whose backing session has been revoked', async () => {
    process.env.JWT_SECRET = JWT_SECRET;
    const prisma = {
      user: { findFirst: jest.fn().mockResolvedValue({ id: 'u', platformRole: null }) },
      session: { findFirst: jest.fn().mockResolvedValue(null) },
      organizationMembership: { findFirst: jest.fn() },
    };
    const guard = buildGuard(false, prisma);
    const ctx = createContext(signJwt({ sub: 'u', email: 'a@b.c', orgId: 'o', role: 'employee', permissions: [], sid: 'session-1' }, JWT_SECRET, 60));
    await expect(guard.canActivate(ctx)).rejects.toThrow('Session revoked or expired');
    expect(prisma.session.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: 'session-1', userId: 'u', revokedAt: null }) }));
  });

  it('rejects an inactive organization membership', async () => {
    process.env.JWT_SECRET = JWT_SECRET;
    const prisma = {
      user: { findFirst: jest.fn().mockResolvedValue({ id: 'u', platformRole: null }) },
      organizationMembership: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    const guard = buildGuard(false, prisma);
    const ctx = createContext(
      signJwt({ sub: 'u', email: 'a@b.c', orgId: 'o', role: 'admin', permissions: [] }, JWT_SECRET, 60),
    );
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('rejects an inactive or deleted account even when its access token is valid', async () => {
    process.env.JWT_SECRET = JWT_SECRET;
    const prisma = {
      user: { findFirst: jest.fn().mockResolvedValue(null) },
      organizationMembership: { findFirst: jest.fn() },
    };
    const guard = buildGuard(false, prisma);
    const ctx = createContext(signJwt({ sub: 'u', email: 'a@b.c', orgId: 'o', role: 'admin', permissions: [] }, JWT_SECRET, 60));
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
    expect(prisma.organizationMembership.findFirst).not.toHaveBeenCalled();
  });

  it('blocks normal workspace access until the temporary password is changed', async () => {
    process.env.JWT_SECRET = JWT_SECRET;
    const prisma = {
      user: { findFirst: jest.fn().mockResolvedValue({ id: 'u', mustChangePassword: true, platformRole: null }) },
      organizationMembership: { findFirst: jest.fn() },
    };
    const guard = buildGuard(false, prisma);
    const ctx = createContext(signJwt({ sub: 'u', email: 'a@b.c', orgId: 'o', role: 'org_admin', permissions: [] }, JWT_SECRET, 60));
    await expect(guard.canActivate(ctx)).rejects.toThrow('PASSWORD_CHANGE_REQUIRED');
    expect(prisma.organizationMembership.findFirst).not.toHaveBeenCalled();
  });

  it('throws UnauthorizedException when no token is present', async () => {
    const guard = buildGuard(false);
    const ctx = createContext(undefined);
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('throws UnauthorizedException for an invalid token', async () => {
    const guard = buildGuard(false);
    const ctx = createContext('not-a-valid-token');
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });
});

