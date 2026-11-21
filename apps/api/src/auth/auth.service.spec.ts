import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { JwtPayload, signJwt, verifyJwt, sha256, hashPassword, verifyPassword } from './crypto';
import * as crypto from './crypto';

const JWT_SECRET = 'test-secret';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: any;

  const baseUser = {
    id: 'user-1',
    email: 'jane@example.com',
    passwordHash: 'hashed',
    firstName: 'Jane',
    lastName: 'Doe',
    isActive: true,
    mustChangePassword: false,
  };
  const org = { id: 'org-1', name: 'Acme Corp', slug: 'acme', status: 'ACTIVE' };
  const role = {
    id: 'role-1',
    key: 'admin',
    permissions: [{ permission: { key: 'employees.view' } }],
  };
  const membership = {
    id: 'mem-1',
    userId: 'user-1',
    organizationId: 'org-1',
    isActive: true,
    role,
    organization: org,
  };

  beforeEach(async () => {
    process.env.JWT_SECRET = JWT_SECRET;
    prisma = {
      user: { findUnique: jest.fn(), findFirst: jest.fn(), update: jest.fn() },
      organizationMembership: { findFirst: jest.fn() },
      tenantSubscription: { findUnique: jest.fn().mockResolvedValue(null) },
      session: {
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: jest.fn(async (callback: any) => callback(prisma)),
      $executeRaw: jest.fn(),
      auditLog: { create: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [AuthService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<AuthService>(AuthService);

    prisma.user.findUnique.mockImplementation(async ({ where }: any) =>
      where.email === baseUser.email || where.id === baseUser.id ? baseUser : null,
    );
    prisma.organizationMembership.findFirst.mockResolvedValue(membership);
    prisma.session.create.mockResolvedValue({ id: 'sess-1' });
    prisma.session.findFirst.mockResolvedValue({ id: 'sess-1' });
  });

  describe('validateCredentials', () => {
    it('rejects unknown user', async () => {
      const verify = jest.spyOn(crypto, 'verifyPassword');
      try {
        await expect(service.validateCredentials('nobody@example.com', 'x')).rejects.toThrow(UnauthorizedException);
        expect(verify).toHaveBeenCalledWith('x', expect.stringMatching(/^scrypt:/));
      } finally {
        jest.restoreAllMocks();
      }
    });

    it('rejects wrong password', async () => {
      jest.spyOn(crypto, 'verifyPassword').mockReturnValue(false);
      await expect(service.validateCredentials(baseUser.email, 'wrong')).rejects.toThrow(
        UnauthorizedException,
      );
      jest.restoreAllMocks();
    });

    it('rejects inactive user', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({ ...baseUser, isActive: false });
      await expect(service.validateCredentials(baseUser.email, 'x')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('rejects a soft-deleted user', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({ ...baseUser, deletedAt: new Date() });
      await expect(service.validateCredentials(baseUser.email, 'x')).rejects.toThrow(UnauthorizedException);
    });

    it('returns the user when credentials are valid', async () => {
      jest.spyOn(crypto, 'verifyPassword').mockReturnValue(true);
      await expect(service.validateCredentials(baseUser.email, 'x')).resolves.toEqual(baseUser);
      jest.restoreAllMocks();
    });

    it('rejects an expired temporary credential even when its password is correct', async () => {
      jest.spyOn(crypto, 'verifyPassword').mockReturnValue(true);
      prisma.user.findUnique.mockResolvedValueOnce({ ...baseUser, mustChangePassword: true, temporaryPasswordExpiresAt: new Date(Date.now() - 1) });
      try {
        await expect(service.validateCredentials(baseUser.email, 'temporary-password')).rejects.toThrow('TEMPORARY_CREDENTIAL_EXPIRED');
      } finally {
        jest.restoreAllMocks();
      }
    });
  });

  describe('login', () => {
    it('issues an access token and persists a hashed refresh token', async () => {
      jest.spyOn(crypto, 'verifyPassword').mockReturnValue(true);
      try {
        const result = await service.login(baseUser.email, 'pw', { ipAddress: '1.2.3.4', userAgent: 'test' });
        expect(result.accessToken).toBeTruthy();
        expect(result.refreshToken).toBeTruthy();
        expect(result.user.email).toBe(baseUser.email);
        expect(result.organization.id).toBe(org.id);
        expect(result.permissions).toEqual(['employees.view']);

        const sessionArg = prisma.session.create.mock.calls[0][0].data;
        expect(sessionArg.refreshTokenHash).toBe(sha256(result.refreshToken));
        expect(sessionArg.refreshTokenHash).not.toBe(result.refreshToken);
        expect(sessionArg.userId).toBe(baseUser.id);
      } finally {
        jest.restoreAllMocks();
      }
    });

    it('throws when the user has no active membership', async () => {
      jest.spyOn(crypto, 'verifyPassword').mockReturnValue(true);
      prisma.organizationMembership.findFirst.mockResolvedValueOnce(null);
      try {
        await expect(service.login(baseUser.email, 'pw', {})).rejects.toThrow(UnauthorizedException);
      } finally {
        jest.restoreAllMocks();
      }
    });

    it('marks a temporary-password session for first-login change', async () => {
      jest.spyOn(crypto, 'verifyPassword').mockReturnValue(true);
      prisma.user.findUnique.mockResolvedValueOnce({ ...baseUser, mustChangePassword: true, temporaryPasswordExpiresAt: new Date(Date.now() + 60_000) });
      const result = await service.login(baseUser.email, 'temporary-password', {});
      expect(result.mustChangePassword).toBe(true);
      expect(service.verifyAccessToken(result.accessToken)?.mustChangePassword).toBe(true);
      jest.restoreAllMocks();
    });

    it('keeps platform administrators in platform scope even if they have tenant memberships', async () => {
      jest.spyOn(crypto, 'verifyPassword').mockReturnValue(true);
      prisma.user.findUnique.mockResolvedValueOnce({
        ...baseUser,
        platformRole: { key: 'platform_admin', scope: 'PLATFORM' },
        memberships: [membership],
      });
      try {
        const result = await service.login(baseUser.email, 'pw', {});
        expect(result.organization).toBeNull();
        expect(result.role).toBe('platform_admin');
        expect(prisma.session.create.mock.calls.at(-1)?.[0].data.organizationId).toBeNull();
      } finally {
        jest.restoreAllMocks();
      }
    });
  });

  describe('refresh', () => {
    function issued(ttl = 10) {
      const token = signJwt(
        { sub: 'user-1', email: 'jane@example.com', orgId: 'org-1', role: 'admin', permissions: [] },
        JWT_SECRET,
        ttl,
      );
      return { token, hash: sha256(token) };
    }

    it('rotates the refresh token on a valid session', async () => {
      const { token, hash } = issued();
      const session = {
        id: 'sess-1',
        userId: 'user-1',
        organizationId: 'org-1',
        refreshTokenHash: hash,
        expiresAt: new Date(Date.now() + 60_000),
        revokedAt: null,
        user: { isActive: true },
      };
      prisma.session.findFirst.mockResolvedValueOnce(session);
      prisma.session.updateMany.mockResolvedValueOnce({ count: 1 });

      const result = await service.refresh(token);
      expect(result.accessToken).toBeTruthy();
      expect(result.refreshToken).not.toBe(token);
      expect(prisma.session.updateMany).toHaveBeenCalledWith({
        where: { id: 'sess-1', refreshTokenHash: hash, revokedAt: null, expiresAt: { gt: expect.any(Date) } },
        data: expect.objectContaining({ refreshTokenHash: expect.any(String) }),
      });
      jest.restoreAllMocks();
    });

    it('rejects concurrent reuse after another request already rotated the refresh token', async () => {
      const { token, hash } = issued();
      prisma.session.findFirst.mockResolvedValueOnce({
        id: 'sess-1', userId: 'user-1', organizationId: 'org-1', refreshTokenHash: hash,
        expiresAt: new Date(Date.now() + 60_000), revokedAt: null, user: { isActive: true },
      });
      prisma.session.updateMany.mockResolvedValueOnce({ count: 0 });
      await expect(service.refresh(token)).rejects.toThrow(UnauthorizedException);
    });

    it('rejects an expired session', async () => {
      const { token, hash } = issued();
      prisma.session.findFirst.mockResolvedValueOnce({
        id: 'sess-2',
        userId: 'user-1',
        organizationId: 'org-1',
        refreshTokenHash: hash,
        expiresAt: new Date(Date.now() - 60_000),
        revokedAt: null,
        user: { isActive: true },
      });
      await expect(service.refresh(token)).rejects.toThrow(UnauthorizedException);
    });

    it('rejects a revoked session (revoked sessions are not found)', async () => {
      const { token } = issued();
      prisma.session.findFirst.mockResolvedValueOnce(null);
      await expect(service.refresh(token)).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('logout', () => {
    it('revokes a provided refresh token', async () => {
      const token = signJwt(
        { sub: 'user-1', email: 'a@b.c', orgId: 'org-1', role: null, permissions: [] },
        JWT_SECRET,
        10,
      );
      await service.logout(token);
      expect(prisma.session.updateMany).toHaveBeenCalledWith({
        where: { refreshTokenHash: sha256(token), revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });

    it('revokes the session by access-token session id even if refresh rotation changed its token hash', async () => {
      const accessToken = signJwt(
        { sub: 'user-1', email: 'a@b.c', orgId: 'org-1', role: null, permissions: [], sid: 'sess-1' },
        JWT_SECRET,
        60,
      );

      await service.logout('old-refresh-token', accessToken);

      expect(prisma.session.updateMany).toHaveBeenNthCalledWith(1, {
        where: { id: 'sess-1', userId: 'user-1', revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
      expect(prisma.session.updateMany).toHaveBeenNthCalledWith(2, {
        where: { refreshTokenHash: sha256('old-refresh-token'), revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });

    it('uses an expired but signed access token only to revoke the session after concurrent refresh rotation', async () => {
      const expiredAccessToken = signJwt(
        { sub: 'user-1', email: 'a@b.c', orgId: 'org-1', role: null, permissions: [], sid: 'sess-1' },
        JWT_SECRET,
        -1,
      );

      await service.logout('rotated-away-refresh-token', expiredAccessToken);

      expect(prisma.session.updateMany).toHaveBeenNthCalledWith(1, {
        where: { id: 'sess-1', userId: 'user-1', revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
      expect(service.verifyAccessToken(expiredAccessToken)).toBeNull();
    });

    it('is a no-op when no refresh token is present', async () => {
      await expect(service.logout(undefined)).resolves.toBeUndefined();
      expect(prisma.session.updateMany).not.toHaveBeenCalled();
    });
  });

describe('Auth Service - Registration', () => {
  let service: AuthService;
  let prisma: PrismaService;

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [],
      providers: [
        AuthService,
        {
          provide: PrismaService,
          useValue: {
            $transaction: async (fn: any) => fn(),
            user: {
              findUnique: async () => null,
              create: async () => ({ id: 'user-1', email: 'test@test.com', passwordHash: 'hash', isActive: false }),
            },
            organization: {
              findUnique: async () => null,
              create: async () => ({ id: 'org-1', name: 'Test Org', slug: 'test-org', status: 'ACTIVE' }),
            },
            organizationMembership: {
              create: async () => ({ id: 'membership-1', userId: 'user-1', organizationId: 'org-1', roleId: 'role-1', isActive: true, joinedAt: new Date() }),
            },
            role: {
              findFirst: async () => null,
              create: async () => ({ id: 'role-1', name: 'Org Admin', key: 'org_admin', scope: 'ORGANIZATION', organizationId: 'org-1', isSystem: true }),
            },
            permission: async () => [],
            rolePermission: async () => {},
            tenantSubscription: {
              create: async () => ({ id: 'sub-1', organizationId: 'org-1', planId: 'plan-1', status: 'TRIAL', startsAt: new Date() }),
            },
            subscriptionPlan: {
              findUnique: async () => ({ id: 'plan-1', key: 'starter', name: 'Starter', description: 'Starter plan', isActive: true }),
            },
            organizationInvitation: {
              create: async () => ({ id: 'inv-1', organizationId: 'org-1', email: 'test@test.com', roleId: 'role-1', tokenHash: 'hash', expiresAt: new Date(Date.now() + 86400000), status: 'PENDING', invitedById: 'user-1' }),
            },
            session: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
          },
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  it('blocks legacy organization registration so a paid checkout is required', async () => {
    await expect(service.register({ companyName: 'Test Company', officialEmail: 'test@test.com', phone: '', country: '', industry: '', employeeCount: 1, adminName: 'Test Owner', adminEmail: 'test@test.com', password: 'Password123456', planKey: 'starter' })).rejects.toThrow('PAID_CHECKOUT_REQUIRED');
  });

  it('revokes a provided refresh token', async () => {
    const token = signJwt(
      { sub: 'user-1', email: 'a@b.c', orgId: 'org-1', role: null, permissions: [] },
      JWT_SECRET,
      10,
    );
    await expect(service.logout(token)).resolves.toBeUndefined();
    expect((prisma as unknown as { session: { updateMany: jest.Mock } }).session.updateMany).toHaveBeenCalledWith({
      where: { refreshTokenHash: sha256(token), revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });
  });

  describe('verifyAccessToken', () => {
    it('returns the payload for a valid token', () => {
      const token = signJwt(
        { sub: 'user-1', email: 'a@b.c', orgId: 'org-1', role: 'admin', permissions: ['employees.view'] },
        JWT_SECRET,
        60,
      );
      const payload = service.verifyAccessToken(token);
      expect(payload?.sub).toBe('user-1');
      expect(payload?.permissions).toEqual(['employees.view']);
    });

    it('returns null for an expired token', () => {
      const token = signJwt(
        { sub: 'user-1', email: 'a@b.c', orgId: 'org-1', role: 'admin', permissions: [] },
        JWT_SECRET,
        -5,
      );
      expect(service.verifyAccessToken(token)).toBeNull();
    });

    it('treats the exp timestamp as exclusive', () => {
      const token = signJwt(
        { sub: 'user-1', email: 'jane@example.com', orgId: 'org-1', role: 'admin', permissions: [] },
        JWT_SECRET,
        0,
      );
      expect(service.verifyAccessToken(token)).toBeNull();
    });

    it('returns null for a tampered token', () => {
      const token =
        signJwt(
          { sub: 'user-1', email: 'a@b.c', orgId: 'org-1', role: 'admin', permissions: [] },
          JWT_SECRET,
          60,
        ) + 'x';
      expect(service.verifyAccessToken(token)).toBeNull();
    });
  });

  describe('me', () => {
    const payload: JwtPayload = {
      sub: 'user-1',
      email: 'a@b.c',
      orgId: 'org-1',
      role: 'admin',
      permissions: [],
      sid: 'sess-1',
      iat: 0,
      exp: 0,
    };

    it('returns the user, organization, role and permissions', async () => {
      const result = await service.me(payload);
      expect(result.user.email).toBe(baseUser.email);
      expect(result.organization.id).toBe(org.id);
      expect(result.role).toBe('admin');
      expect(result.permissions).toEqual(['employees.view']);
      expect(result.planModules).toBeNull();
    });

    it('throws when the user is inactive', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({ ...baseUser, isActive: false });
      await expect(service.me(payload)).rejects.toThrow(UnauthorizedException);
    });

    it('rejects an access token after its session has been revoked', async () => {
      prisma.session.findFirst.mockResolvedValueOnce(null);
      await expect(service.me(payload)).rejects.toThrow('Session revoked or expired');
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });

    it('throws when there is no active membership', async () => {
      prisma.organizationMembership.findFirst.mockResolvedValueOnce(null);
      await expect(service.me(payload)).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('first-login password change', () => {
    it('replaces and invalidates the temporary password and records no credential value', async () => {
      const currentPassword = 'temporary-password-123';
      const newPassword = 'a-different-password-456';
      const accessToken = signJwt({ sub: baseUser.id, email: baseUser.email, orgId: org.id, role: 'org_admin', permissions: [], sid: 'sess-1' }, JWT_SECRET, 600);
      prisma.session.findFirst.mockResolvedValue({ id: 'sess-1' });
      prisma.user.findFirst.mockResolvedValue({ id: baseUser.id, passwordHash: hashPassword(currentPassword), mustChangePassword: true, temporaryPasswordExpiresAt: new Date(Date.now() + 60_000) });

      await expect(service.changeInitialPassword(accessToken, currentPassword, newPassword, newPassword)).resolves.toEqual({ changed: true });
      const updated = prisma.user.update.mock.calls[0][0].data;
      expect(updated.mustChangePassword).toBe(false);
      expect(updated.temporaryPasswordExpiresAt).toBeNull();
      expect(verifyPassword(currentPassword, updated.passwordHash)).toBe(false);
      expect(verifyPassword(newPassword, updated.passwordHash)).toBe(true);
      expect(JSON.stringify(prisma.auditLog.create.mock.calls)).not.toContain(currentPassword);
    });
  });

  it('signJwt/verifyJwt round-trip consistently', () => {
    const token = signJwt(
      { sub: 'u', email: 'a@b.c', orgId: 'o', role: null, permissions: [] },
      JWT_SECRET,
      60,
    );
    expect(verifyJwt(token, JWT_SECRET)?.sub).toBe('u');
  });
});
