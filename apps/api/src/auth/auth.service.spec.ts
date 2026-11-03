import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { JwtPayload, signJwt, verifyJwt, sha256 } from './crypto';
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
  };
  const org = { id: 'org-1', name: 'Acme Corp', slug: 'acme' };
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
      user: { findUnique: jest.fn() },
      organizationMembership: { findFirst: jest.fn() },
      session: {
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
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
  });

  describe('validateCredentials', () => {
    it('rejects unknown user', async () => {
      await expect(service.validateCredentials('nobody@example.com', 'x')).rejects.toThrow(
        UnauthorizedException,
      );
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

    it('returns the user when credentials are valid', async () => {
      jest.spyOn(crypto, 'verifyPassword').mockReturnValue(true);
      await expect(service.validateCredentials(baseUser.email, 'x')).resolves.toEqual(baseUser);
      jest.restoreAllMocks();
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
      jest.spyOn(prisma.session, 'update').mockResolvedValueOnce({ id: 'sess-1', refreshTokenHash: 'new-hash' });

      const result = await service.refresh(token);
      expect(result.accessToken).toBeTruthy();
      expect(result.refreshToken).not.toBe(token);
      expect(prisma.session.update).toHaveBeenCalledWith({
        where: { id: 'sess-1' },
        data: expect.objectContaining({ refreshTokenHash: expect.any(String) }),
      });
      jest.restoreAllMocks();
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

    it('is a no-op when no refresh token is present', async () => {
      await expect(service.logout(undefined)).resolves.toBeUndefined();
      expect(prisma.session.updateMany).not.toHaveBeenCalled();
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
      iat: 0,
      exp: 0,
    };

    it('returns the user, organization, role and permissions', async () => {
      const result = await service.me(payload);
      expect(result.user.email).toBe(baseUser.email);
      expect(result.organization.id).toBe(org.id);
      expect(result.role).toBe('admin');
      expect(result.permissions).toEqual(['employees.view']);
    });

    it('throws when the user is inactive', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({ ...baseUser, isActive: false });
      await expect(service.me(payload)).rejects.toThrow(UnauthorizedException);
    });

    it('throws when there is no active membership', async () => {
      prisma.organizationMembership.findFirst.mockResolvedValueOnce(null);
      await expect(service.me(payload)).rejects.toThrow(UnauthorizedException);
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

  });
