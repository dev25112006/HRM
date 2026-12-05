import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';
import { sha256, verifyPassword } from './crypto';

describe('AuthService password reset', () => {
  let prisma: any;
  let service: AuthService;
  const previous = {
    emailKey: process.env.EMAIL_PROVIDER_API_KEY,
    emailFrom: process.env.EMAIL_FROM,
    appUrl: process.env.PUBLIC_APP_URL,
    nodeEnv: process.env.NODE_ENV,
  };
  const user = { id: 'user-1', email: 'jane@example.test', isActive: true, deletedAt: null, passwordHash: 'old-hash' };

  beforeEach(() => {
    prisma = { user: { findUnique: jest.fn(), update: jest.fn() }, session: { updateMany: jest.fn() }, auditLog: { create: jest.fn() }, $queryRaw: jest.fn(), $executeRaw: jest.fn(), $transaction: jest.fn() };
    service = new AuthService(prisma as unknown as PrismaService);
    process.env.EMAIL_PROVIDER_API_KEY = 'test-api-key';
    process.env.EMAIL_FROM = 'People Pilot <no-reply@example.test>';
    process.env.PUBLIC_APP_URL = 'https://hrm.example.test';
    process.env.NODE_ENV = 'test';
  });

  afterEach(() => {
    if (previous.emailKey === undefined) delete process.env.EMAIL_PROVIDER_API_KEY; else process.env.EMAIL_PROVIDER_API_KEY = previous.emailKey;
    if (previous.emailFrom === undefined) delete process.env.EMAIL_FROM; else process.env.EMAIL_FROM = previous.emailFrom;
    if (previous.appUrl === undefined) delete process.env.PUBLIC_APP_URL; else process.env.PUBLIC_APP_URL = previous.appUrl;
    if (previous.nodeEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = previous.nodeEnv;
    jest.restoreAllMocks();
  });

  it('returns the same accepted response for unknown accounts without sending mail', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(service.requestPasswordReset('missing@example.test')).resolves.toEqual({ accepted: true });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('emails a one-time token while persisting only its hash', async () => {
    prisma.user.findUnique.mockResolvedValue(user);
    const tx = { $executeRaw: jest.fn(), auditLog: { create: jest.fn() } };
    prisma.$transaction.mockImplementation((work: (client: typeof tx) => Promise<unknown>) => work(tx));
    const send = jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true } as Response);

    await expect(service.requestPasswordReset(' Jane@Example.Test ')).resolves.toEqual({ accepted: true });
    const message = JSON.parse(String(send.mock.calls[0][1]?.body)) as { from: string; text: string };
    expect(message.from).toBe('People Pilot <no-reply@example.test>');
    const resetUrl = new URL(message.text.match(/https:\/\/[^\s]+/)![0]);
    const token = new URLSearchParams(resetUrl.hash.slice(1)).get('token')!;
    expect(resetUrl.searchParams.has('token')).toBe(false);
    expect(token).toMatch(/^[a-f0-9]{64}$/);
    const insert = tx.$executeRaw.mock.calls[1][0] as { values: unknown[] };
    expect(insert.values).toContain(sha256(token));
    expect(insert.values).not.toContain(token);
  });

  it('consumes a valid token, changes the password, and revokes sessions', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([{ id: 'reset-1', userId: user.id }]), $executeRaw: jest.fn(), user: { findFirst: jest.fn().mockResolvedValue({ id: user.id }), update: jest.fn() }, session: { updateMany: jest.fn() }, auditLog: { create: jest.fn() } };
    prisma.$transaction.mockImplementation((work: (client: typeof tx) => Promise<unknown>) => work(tx));
    await expect(service.resetPassword('a'.repeat(64), 'a-long-secure-password', 'a-long-secure-password')).resolves.toEqual({ reset: true });
    expect(tx.$queryRaw.mock.calls[0][0].values).toContain(sha256('a'.repeat(64)));
    expect(tx.user.update.mock.calls[0][0].data.passwordHash).not.toBe('a-long-secure-password');
    expect(verifyPassword('a-long-secure-password', tx.user.update.mock.calls[0][0].data.passwordHash)).toBe(true);
    expect(tx.session.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: user.id, revokedAt: null } }));
  });

  it('rejects reused, missing, and expired tokens without changing a password', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([]), $executeRaw: jest.fn(), user: { findFirst: jest.fn(), update: jest.fn() }, session: { updateMany: jest.fn() }, auditLog: { create: jest.fn() } };
    prisma.$transaction.mockImplementation((work: (client: typeof tx) => Promise<unknown>) => work(tx));
    await expect(service.resetPassword('b'.repeat(64), 'a-long-secure-password', 'a-long-secure-password')).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.$queryRaw.mock.calls[0][0].sql).toContain('"expiresAt" > NOW()');
    expect(tx.user.update).not.toHaveBeenCalled();
  });

  it('rejects short or mismatched passwords before touching reset tokens', async () => {
    await expect(service.resetPassword('c'.repeat(64), 'short', 'short')).rejects.toThrow('PASSWORD_TOO_SHORT');
    await expect(service.resetPassword('c'.repeat(64), 'a-long-secure-password', 'a-different-password')).rejects.toThrow('PASSWORDS_DO_NOT_MATCH');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
