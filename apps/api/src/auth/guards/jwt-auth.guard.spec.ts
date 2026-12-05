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

  it('rejects an unauthenticated request before querying session data', async () => {
    const prisma = {
      user: { findFirst: jest.fn() },
      session: { findFirst: jest.fn() },
      organizationMembership: { findFirst: jest.fn() },
    };
    const guard = buildGuard(false, prisma);
    const ctx = createContext();

    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.user.findFirst).not.toHaveBeenCalled();
    expect(prisma.session.findFirst).not.toHaveBeenCalled();
  });

  it('authorizes a request with a valid access token', async () => {
    process.env.JWT_SECRET = JWT_SECRET;
    const prisma = {
      user: { findFirst: jest.fn().mockResolvedValue({ id: 'u', mustChangePassword: false, platformRole: null, memberships: [{ role: { key: 'org_admin', scope: 'ORGANIZATION', permissions: [{ permission: { key: 'employees.view' } }, { permission: { key: 'platform.tenants.view' } }] } }] }) },
      session: { findFirst: jest.fn().mockResolvedValue({ id: 'session-1' }) },
      organizationMembership: {
        findFirst: jest.fn().mockResolvedValue({ role: { key: 'org_admin', scope: 'ORGANIZATION', permissions: [{ permission: { key: 'employees.view' } }, { permission: { key: 'platform.tenants.view' } }] } }),
      },
    };
    const guard = buildGuard(false, prisma);
    const ctx = createContext(
      signJwt({ sub: 'u', email: 'a@b.c', orgId: 'o', role: 'admin', permissions: [], sid: 'session-1' }, JWT_SECRET, 60),
    );
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect((ctx as any)._request.user).toBeDefined();
    expect(prisma.organizationMembership.findFirst).not.toHaveBeenCalled();
    expect((ctx as any)._request.user).toMatchObject({ role: 'org_admin', permissions: ['employees.view'] });
    expect(prisma.user.findFirst).toHaveBeenCalledTimes(1);
    expect(prisma.user.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ sessions: { some: expect.objectContaining({ id: 'session-1', revokedAt: null }) }, memberships: { some: expect.objectContaining({ organizationId: 'o', accountAccessStatus: 'ACTIVE' }) } }),
      select: expect.objectContaining({ memberships: expect.objectContaining({ where: expect.objectContaining({ organizationId: 'o' }) }) }),
    }));
  });

  it('rejects protected requests immediately after organization membership blocking', async () => {
    process.env.JWT_SECRET = JWT_SECRET;
    const prisma = {
      user: { findFirst: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'u', mustChangePassword: false, platformRole: null }) },
      session: { findFirst: jest.fn().mockResolvedValue({ id: 'session-1' }) },
      organizationMembership: { findFirst: jest.fn().mockResolvedValue({ id: 'membership-1' }) },
    };
    const guard = buildGuard(false, prisma);
    const ctx = createContext(signJwt({ sub: 'u', email: 'a@b.c', orgId: 'o', role: 'employee', permissions: [], sid: 'session-1' }, JWT_SECRET, 60));
    await expect(guard.canActivate(ctx)).rejects.toThrow('ACCOUNT_BLOCKED');
  });

  it('uses current tenant role grants instead of stale permissions embedded in the access token', async () => {
    process.env.JWT_SECRET = JWT_SECRET;
    const prisma = {
      user: { findFirst: jest.fn().mockResolvedValue({ id: 'u', mustChangePassword: false, platformRole: null, memberships: [{ role: { key: 'employee', scope: 'ORGANIZATION', permissions: [{ permission: { key: 'employees.view' } }] } }] }) },
      session: { findFirst: jest.fn().mockResolvedValue({ id: 'session-1' }) },
      organizationMembership: {
        findFirst: jest.fn().mockResolvedValue({ role: { key: 'employee', scope: 'ORGANIZATION', permissions: [{ permission: { key: 'employees.view' } }] } }),
      },
    };
    const guard = buildGuard(false, prisma);
    const ctx = createContext(signJwt(
      { sub: 'u', email: 'a@b.c', orgId: 'o', role: 'org_admin', permissions: ['employees.view', 'employees.update', 'payroll.view'], sid: 'session-1' },
      JWT_SECRET,
      60,
    ));

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect((ctx as any)._request.user).toMatchObject({ role: 'employee', permissions: ['employees.view'] });
  });

  it('uses the current platform role instead of a stale role claim', async () => {
    process.env.JWT_SECRET = JWT_SECRET;
    const prisma = {
      user: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'u',
          mustChangePassword: false,
          platformRole: { key: 'platform_auditor', scope: 'PLATFORM', permissions: [{ permission: { key: 'platform.tenants.view' } }] },
        }),
      },
      session: { findFirst: jest.fn().mockResolvedValue({ id: 'session-1' }) },
      organizationMembership: { findFirst: jest.fn() },
    };
    const guard = buildGuard(false, prisma);
    const ctx = createContext(signJwt(
      { sub: 'u', email: 'a@b.c', orgId: null, role: 'platform_admin', permissions: [], sid: 'session-1' },
      JWT_SECRET,
      60,
    ));

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect((ctx as any)._request.user).toMatchObject({ role: 'platform_auditor', permissions: ['platform.tenants.view'] });
  });

  it('rejects a token whose backing session has been revoked', async () => {
    process.env.JWT_SECRET = JWT_SECRET;
    const prisma = {
      user: { findFirst: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'u', mustChangePassword: false, platformRole: null }) },
      session: { findFirst: jest.fn().mockResolvedValue(null) },
      organizationMembership: { findFirst: jest.fn() },
    };
    const guard = buildGuard(false, prisma);
    const ctx = createContext(signJwt({ sub: 'u', email: 'a@b.c', orgId: 'o', role: 'employee', permissions: [], sid: 'session-1' }, JWT_SECRET, 60));
    await expect(guard.canActivate(ctx)).rejects.toThrow('Session revoked or expired');
    expect(prisma.session.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: 'session-1', userId: 'u', revokedAt: null }) }));
  });

  it('rejects signed access tokens without a session id instead of skipping revocation checks', async () => {
    process.env.JWT_SECRET = JWT_SECRET;
    const prisma = {
      user: { findFirst: jest.fn() },
      session: { findFirst: jest.fn() },
      organizationMembership: { findFirst: jest.fn() },
    };
    const guard = buildGuard(false, prisma);
    const ctx = createContext(signJwt({ sub: 'u', email: 'a@b.c', orgId: 'o', role: 'admin', permissions: [] }, JWT_SECRET, 60));

    await expect(guard.canActivate(ctx)).rejects.toThrow('Invalid session token');
    expect(prisma.session.findFirst).not.toHaveBeenCalled();
    expect(prisma.organizationMembership.findFirst).not.toHaveBeenCalled();
  });

  it('rejects an inactive organization membership', async () => {
    process.env.JWT_SECRET = JWT_SECRET;
    const prisma = {
      user: { findFirst: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'u', mustChangePassword: false }) },
      session: { findFirst: jest.fn().mockResolvedValue({ id: 'session-1' }) },
      organizationMembership: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    const guard = buildGuard(false, prisma);
    const ctx = createContext(
      signJwt({ sub: 'u', email: 'a@b.c', orgId: 'o', role: 'admin', permissions: [], sid: 'session-1' }, JWT_SECRET, 60),
    );
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('rejects an inactive or deleted account even when its access token is valid', async () => {
    process.env.JWT_SECRET = JWT_SECRET;
    const prisma = {
      user: { findFirst: jest.fn().mockResolvedValue(null) },
      session: { findFirst: jest.fn().mockResolvedValue({ id: 'session-1' }) },
      organizationMembership: { findFirst: jest.fn() },
    };
    const guard = buildGuard(false, prisma);
    const ctx = createContext(signJwt({ sub: 'u', email: 'a@b.c', orgId: 'o', role: 'admin', permissions: [], sid: 'session-1' }, JWT_SECRET, 60));
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
    expect(prisma.organizationMembership.findFirst).not.toHaveBeenCalled();
  });

  it('blocks normal workspace access until the temporary password is changed', async () => {
    process.env.JWT_SECRET = JWT_SECRET;
    const prisma = {
      user: { findFirst: jest.fn().mockResolvedValue({ id: 'u', mustChangePassword: true, platformRole: null, memberships: [] }) },
      session: { findFirst: jest.fn().mockResolvedValue({ id: 'session-1' }) },
      organizationMembership: { findFirst: jest.fn() },
    };
    const guard = buildGuard(false, prisma);
    const ctx = createContext(signJwt({ sub: 'u', email: 'a@b.c', orgId: 'o', role: 'org_admin', permissions: [], sid: 'session-1' }, JWT_SECRET, 60));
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

