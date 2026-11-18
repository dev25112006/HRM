import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { signJwt } from './crypto';
import * as crypto from './crypto';

const JWT_SECRET = 'test-secret';

describe('AuthController (e2e)', () => {
  let app: INestApplication;
  let prisma: any;

  const baseUser = {
    id: 'user-1',
    email: 'jane@example.com',
    passwordHash: 'hashed',
    firstName: 'Jane',
    lastName: 'Doe',
    isActive: true,
  };
  const org = { id: 'org-1', name: 'Acme Corp', slug: 'acme', status: 'ACTIVE' };
  const membership = {
    id: 'mem-1',
    userId: 'user-1',
    organizationId: 'org-1',
    isActive: true,
    role: { id: 'role-1', key: 'admin', permissions: [{ permission: { key: 'employees.view' } }] },
    organization: org,
  };

  beforeEach(async () => {
    process.env.JWT_SECRET = JWT_SECRET;
    prisma = {
      user: { findUnique: jest.fn() },
      organizationMembership: { findFirst: jest.fn() },
      session: { create: jest.fn(), findFirst: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
    };
    prisma.user.findUnique.mockResolvedValue(baseUser);
    prisma.organizationMembership.findFirst.mockResolvedValue(membership);

    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [AuthService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  function bearerToken(): string {
    return signJwt(
      { sub: 'user-1', email: 'jane@example.com', orgId: 'org-1', role: 'admin', permissions: ['employees.view'] },
      JWT_SECRET,
      60,
    );
  }

  describe('GET /auth/me (protected)', () => {
    it('returns 401 when no access token is provided', () => {
      return request(app.getHttpServer()).get('/auth/me').expect(401);
    });

    it('returns 401 for an invalid token', () => {
      return request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', ['access_token=not-a-valid-token'])
        .expect(401);
    });

    it('returns the user, organization and permissions for a valid token', () => {
      return request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', [`access_token=${encodeURIComponent(bearerToken())}`])
        .expect(200)
        .then((res) => {
          expect(res.body.user.email).toBe(baseUser.email);
          expect(res.body.organization.id).toBe(org.id);
          expect(res.body.role).toBe('admin');
          expect(res.body.permissions).toEqual(['employees.view']);
        });
    });
  });

  describe('POST /auth/login validation', () => {
    it('rejects a request missing the password', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'jane@example.com' })
        .expect(400);
    });

    it('rejects an invalid email', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'not-an-email', password: 'secret' })
        .expect(400);
    });
  });

  it('does not allow customer self-registration', () => {
    return request(app.getHttpServer()).post('/auth/register').send({ email: 'owner@example.com' }).expect(410);
  });

  describe('POST /auth/demo-login', () => {
    it('rejects role identifiers outside the allowlist', () => {
      return request(app.getHttpServer())
        .post('/auth/demo-login')
        .send({ role: 'customer_admin' })
        .expect(400);
    });

    it('rate limits demo login requests', async () => {
      const previousMode = process.env.DEMO_MODE_ENABLED;
      process.env.DEMO_MODE_ENABLED = 'false';
      try {
        for (let attempt = 0; attempt < 10; attempt += 1) {
          await request(app.getHttpServer())
            .post('/auth/demo-login')
            .send({ role: 'employee' })
            .expect(503);
        }

        await request(app.getHttpServer())
          .post('/auth/demo-login')
          .send({ role: 'employee' })
          .expect(429);
      } finally {
        if (previousMode === undefined) {
          delete process.env.DEMO_MODE_ENABLED;
        } else {
          process.env.DEMO_MODE_ENABLED = previousMode;
        }
      }
    });
  });

  it('rejects login with invalid credentials', async () => {
    // user exists but password verification fails
    jest.spyOn(crypto, 'verifyPassword').mockReturnValue(false);
    try {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'jane@example.com', password: 'wrong' })
        .expect(401);
    } finally {
      jest.restoreAllMocks();
    }
  });
  describe('POST /auth/logout', () => {
    it('clears auth cookies with matching options', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Cookie', ['refresh_token=abc'])
        .expect(201);

      const cookies = (res.headers['set-cookie'] ?? []) as string[];
      expect(
        cookies.some(
          (cookie) =>
            cookie.startsWith('access_token=;') &&
            cookie.includes('Path=/') &&
            cookie.includes('HttpOnly') &&
            cookie.includes('SameSite=Lax'),
        ),
      ).toBe(true);
      expect(
        cookies.some(
          (cookie) =>
            cookie.startsWith('refresh_token=;') &&
            cookie.includes('Path=/auth') &&
            cookie.includes('HttpOnly') &&
            cookie.includes('SameSite=Lax'),
        ),
      ).toBe(true);
    });
  });

  describe('POST /auth/login rate limiting', () => {
    it('returns 429 after too many attempts from one IP', async () => {
      for (let i = 0; i < 10; i += 1) {
        await request(app.getHttpServer())
          .post('/auth/login')
          .send({ email: 'jane@example.com', password: 'wrong' });
      }

      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'jane@example.com', password: 'wrong' })
        .expect(429);
    });
  });

});
