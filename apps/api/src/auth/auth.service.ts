import {
  BadRequestException,
  ForbiddenException,
  GoneException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma, RoleScope } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import {
  verifyPassword,
  hashPassword,
  signJwt,
  verifyJwt,
  randomToken,
  sha256,
  JwtPayload,
} from './crypto';

const ACCESS_TTL = 15 * 60;
const REFRESH_TTL = 7 * 24 * 60 * 60;
const DEMO_ORGANIZATION_SLUG = 'hrm-demo';
const RESEND_EMAILS_ENDPOINT = 'https://api.resend.com/emails';

const DEMO_ROLE_EMAIL_ENV: Record<string, string> = {
  platform_admin: 'DEMO_PLATFORM_ADMIN_EMAIL',
  org_admin: 'DEMO_ORG_ADMIN_EMAIL',
  hr_manager: 'DEMO_HR_MANAGER_EMAIL',
  employee: 'DEMO_EMPLOYEE_EMAIL',
};
// Keep missing-account login failures on the same expensive password-hash
// path as ordinary failures so email existence is harder to infer by timing.
const DUMMY_PASSWORD_HASH = hashPassword(randomToken(32));

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  constructor(private readonly prisma: PrismaService) {}

  async requestPasswordReset(email: string, meta: { ipAddress?: string; userAgent?: string } = {}) {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email: normalizedEmail }, select: { id: true, email: true, isActive: true, deletedAt: true, passwordHash: true } });
    const apiKey = process.env.EMAIL_PROVIDER_API_KEY;
    const from = process.env.EMAIL_FROM;
    const appUrl = process.env.PUBLIC_APP_URL ?? (process.env.NODE_ENV === 'production' ? undefined : 'http://localhost:3000');
    if (!user || !user.isActive || user.deletedAt || !user.passwordHash || !apiKey || !from || !appUrl) {
      if (user && user.isActive && !user.deletedAt && user.passwordHash && (!apiKey || !from || !appUrl)) this.logger.warn('Password reset email delivery is not configured');
      return { accepted: true };
    }

    const rawToken = randomToken(32);
    const tokenHash = sha256(rawToken);
    const tokenId = randomUUID();
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw(Prisma.sql`UPDATE "PasswordResetToken" SET "usedAt" = NOW() WHERE "userId" = ${user.id} AND "usedAt" IS NULL`);
      await tx.$executeRaw(Prisma.sql`INSERT INTO "PasswordResetToken" ("id", "userId", "tokenHash", "expiresAt") VALUES (${tokenId}, ${user.id}, ${tokenHash}, ${expiresAt})`);
      await tx.auditLog.create({ data: { userId: user.id, action: 'auth.password_reset.requested', entityType: 'User', entityId: user.id, ipAddress: meta.ipAddress, userAgent: meta.userAgent } });
    });

    const baseUrl = appUrl.replace(/\/$/, '');
    // Keep the one-time bearer token in the URL fragment so it is not sent in
    // the frontend HTTP request, proxy logs, or Referer headers.
    const resetUrl = `${baseUrl}/reset-password#token=${encodeURIComponent(rawToken)}`;
    try {
      const response = await fetch(RESEND_EMAILS_ENDPOINT, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` }, body: JSON.stringify({ from, to: user.email, subject: 'Reset your People Pilot password', text: `Use this one-time link to set a new password. It expires in 60 minutes: ${resetUrl}` }), signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error('EMAIL_PROVIDER_REJECTED');
    } catch {
      await this.prisma.$executeRaw(Prisma.sql`UPDATE "PasswordResetToken" SET "usedAt" = NOW() WHERE "id" = ${tokenId} AND "usedAt" IS NULL`);
      this.logger.warn('Password reset email delivery failed');
    }
    return { accepted: true };
  }

  async resetPassword(token: string, password: string, confirmPassword: string, meta: { ipAddress?: string; userAgent?: string } = {}) {
    if (password.length < 12) throw new BadRequestException('PASSWORD_TOO_SHORT');
    if (password !== confirmPassword) throw new BadRequestException('PASSWORDS_DO_NOT_MATCH');
    if (!/^[a-f0-9]{64}$/i.test(token)) throw new BadRequestException('RESET_TOKEN_INVALID_OR_EXPIRED');
    const tokenHash = sha256(token);
    await this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ id: string; userId: string }>>(Prisma.sql`UPDATE "PasswordResetToken" SET "usedAt" = NOW() WHERE "tokenHash" = ${tokenHash} AND "usedAt" IS NULL AND "expiresAt" > NOW() RETURNING "id", "userId"`);
      const reset = rows[0];
      if (!reset) throw new BadRequestException('RESET_TOKEN_INVALID_OR_EXPIRED');
      const activeUser = await tx.user.findFirst({ where: { id: reset.userId, isActive: true, deletedAt: null }, select: { id: true } });
      if (!activeUser) throw new BadRequestException('RESET_TOKEN_INVALID_OR_EXPIRED');
      await tx.user.update({ where: { id: reset.userId }, data: { passwordHash: hashPassword(password) } });
      await tx.session.updateMany({ where: { userId: reset.userId, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.$executeRaw(Prisma.sql`UPDATE "PasswordResetToken" SET "usedAt" = NOW() WHERE "userId" = ${reset.userId} AND "usedAt" IS NULL`);
      await tx.auditLog.create({ data: { userId: reset.userId, action: 'auth.password_reset.completed', entityType: 'User', entityId: reset.userId, ipAddress: meta.ipAddress, userAgent: meta.userAgent } });
    });
    return { reset: true };
  }

  private get jwtSecret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error('JWT_SECRET environment variable is not set');
    return secret;
  }

  async validateCredentials(email: string, password: string) {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        platformRole: {
          include: { permissions: { include: { permission: true } } },
        },
        memberships: { where: { isActive: true } },
      },
    });
    if (!user || !user.passwordHash || !user.isActive || user.deletedAt) {
      verifyPassword(password, DUMMY_PASSWORD_HASH);
      throw new UnauthorizedException('Invalid credentials');
    }
    const legacyHash = /^[a-f0-9]{64}$/i.test(user.passwordHash);
    const usesScryptHash = /^scrypt:[a-f0-9]{32}:[a-f0-9]{128}$/i.test(user.passwordHash);
    const passwordMatches = verifyPassword(password, user.passwordHash);
    if (!usesScryptHash) verifyPassword(password, DUMMY_PASSWORD_HASH);
    if (!passwordMatches) throw new UnauthorizedException('Invalid credentials');
    if (user.mustChangePassword && (!user.temporaryPasswordExpiresAt || user.temporaryPasswordExpiresAt <= new Date())) throw new UnauthorizedException('TEMPORARY_CREDENTIAL_EXPIRED');
    // Upgrade legacy unsalted SHA-256 password hashes after a successful login.
    if (legacyHash) {
      await this.prisma.user.update({ where: { id: user.id }, data: { passwordHash: hashPassword(password) } });
    }
    return user;
  }

  private async activeMembership(userId: string, organizationId?: string) {
    const where: any = { userId, isActive: true, accountAccessStatus: 'ACTIVE' };
    if (organizationId) {
      where.organizationId = organizationId;
    }
    const membership = await this.prisma.organizationMembership.findFirst({
      where,
      include: { role: { include: { permissions: { include: { permission: true } } } }, organization: true },
      orderBy: { joinedAt: 'asc' },
    });
    if (!membership) {
      const blocked = await this.prisma.organizationMembership.findFirst({ where: { userId, isActive: true, accountAccessStatus: 'BLOCKED', ...(organizationId ? { organizationId } : {}) }, select: { id: true } });
      if (blocked) throw new UnauthorizedException('ACCOUNT_BLOCKED');
      throw new UnauthorizedException('No active organization membership');
    }
    if (!membership.organization || membership.organization.status !== 'ACTIVE') throw new UnauthorizedException('No active organization membership');
    if (membership.role && membership.role.scope !== RoleScope.ORGANIZATION) throw new UnauthorizedException('Invalid organization role');
    const permissions = membership.role?.permissions.map((rp) => rp.permission.key).filter((key) => !key.startsWith('platform.')) ?? [];
    return { membership, permissions };
  }

  async login(email: string, password: string, meta: { ipAddress?: string; userAgent?: string; previousRefreshTokens?: string[]; previousAccessTokens?: string[] }) {
    const user = await this.validateCredentials(email, password);
    let result: Awaited<ReturnType<AuthService['issueSession']>>;
    if (user.platformRole) {
      if (user.platformRole.scope !== RoleScope.PLATFORM) {
        throw new UnauthorizedException('Invalid credentials');
      }

      // Platform identity is an explicitly separate authority scope. Do not
      // silently downgrade it to whichever tenant membership happens to sort first.
      const permissions = user.platformRole.permissions.map(({ permission }) => permission.key);
      result = await this.issueSession(user, null, user.platformRole.key, permissions, meta);
    } else {
      // No platformRole: user relies on organization membership.
      const { membership, permissions } = await this.activeMembership(user.id);
      result = await this.issueSession(user, membership, membership.role?.key ?? null, permissions, meta);
    }

    // Password and role were validated before revoking the prior browser
    // session. Account switching cannot leave the old platform JWT usable.
    for (const token of new Set(meta.previousAccessTokens ?? [])) await this.logout(undefined, token);
    for (const token of new Set(meta.previousRefreshTokens ?? [])) await this.logout(token);
    return result;
  }

  private async issueSession(
    user: {
      id: string;
      email: string;
      firstName: string;
      lastName: string;
      mustChangePassword: boolean;
    },
    membership: {
      organizationId: string;
      organization: { id: string; name: string; slug: string };
    } | null,
    role: string | null,
    permissions: string[],
    meta: { ipAddress?: string; userAgent?: string },
  ) {
    const refreshToken = randomToken(48);
    const session = await this.prisma.session.create({
      data: {
        userId: user.id,
        organizationId: membership?.organizationId ?? null,
        refreshTokenHash: sha256(refreshToken),
        expiresAt: new Date(Date.now() + REFRESH_TTL * 1000),
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      },
    });
    const accessToken = signJwt(
      { sub: user.id, email: user.email, orgId: membership?.organizationId ?? null, role, permissions, sid: session.id, mustChangePassword: user.mustChangePassword },
      this.jwtSecret,
      ACCESS_TTL,
    );

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      },
      organization: membership
        ? {
            id: membership.organization.id,
            name: membership.organization.name,
            slug: membership.organization.slug,
          }
        : null,
      role,
      permissions,
      mustChangePassword: user.mustChangePassword,
      sessionId: session.id,
    };
  }

  async demoLogin(
    roleKey: string,
    meta: {
      ipAddress?: string;
      userAgent?: string;
      previousRefreshToken?: string;
    },
  ) {
    const emailEnv = DEMO_ROLE_EMAIL_ENV[roleKey];
    if (!emailEnv) throw new UnauthorizedException('Invalid demo role');
    if (
      process.env.DEMO_MODE_ENABLED !== 'true' ||
      (process.env.NODE_ENV === 'production' &&
        process.env.DEMO_MODE_ALLOW_PRODUCTION !== 'true')
    ) {
      throw new ServiceUnavailableException('Demo login is disabled');
    }

    const email = process.env[emailEnv]?.trim().toLowerCase();
    if (!email) {
      throw new ServiceUnavailableException(
        `Demo login is enabled but ${emailEnv} is not configured`,
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { email },
      include: {
        platformRole: {
          include: { permissions: { include: { permission: true } } },
        },
        memberships: {
          where: { isActive: true },
          include: {
            role: {
              include: { permissions: { include: { permission: true } } },
            },
            organization: true,
          },
        },
      },
    });

    if (!user || !user.isActive || user.deletedAt) {
      throw new UnauthorizedException('Configured demo account is unavailable');
    }

    let membership: (typeof user.memberships)[number] | null = null;
    let role: string;
    let permissions: string[];

    if (roleKey === 'platform_admin') {
      if (
        user.platformRole?.scope !== RoleScope.PLATFORM ||
        user.platformRole.key !== roleKey ||
        (user.memberships?.length ?? 0) !== 0
      ) {
        throw new ForbiddenException('Configured platform demo account has an invalid role');
      }
      role = user.platformRole.key;
      permissions = user.platformRole.permissions.map(({ permission }) => permission.key);
    } else {
      membership = user.memberships?.[0] ?? null;
      if (
        user.platformRoleId ||
        user.platformRole ||
        user.memberships?.length !== 1 ||
        !membership?.organization ||
        membership.organization.slug !== DEMO_ORGANIZATION_SLUG ||
        membership.organization.status !== 'ACTIVE' ||
        membership.role?.scope !== RoleScope.ORGANIZATION ||
        membership.role.key !== roleKey
      ) {
        throw new ForbiddenException('Configured tenant demo account has an invalid role or membership');
      }
      role = membership.role.key;
      permissions =
        membership.role.permissions?.map((rp) => rp.permission.key).filter((key) => !key.startsWith('platform.')) ?? [];
    }

    const result = await this.issueSession(
      user,
      membership,
      role,
      permissions,
      meta,
    );

    if (meta.previousRefreshToken) {
      await this.logout(meta.previousRefreshToken);
    }

    return result;
  }

  async refresh(refreshToken: string) {
    const hash = sha256(refreshToken);
    const session = await this.prisma.session.findFirst({
      where: { refreshTokenHash: hash, revokedAt: null },
      include: {
        user: {
          include: {
            platformRole: {
              include: { permissions: { include: { permission: true } } },
            },
          },
        },
      },
    });
    if (!session || session.expiresAt < new Date() || !session.user.isActive || session.user.deletedAt) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    let membership: Awaited<ReturnType<AuthService['activeMembership']>>['membership'] | null =
      null;
    let role: string | null = null;
    let permissions: string[] = [];

    if (session.organizationId) {
      const activeMembership = await this.prisma.organizationMembership.findFirst({
        where: {
          userId: session.userId,
          organizationId: session.organizationId,
          isActive: true,
          accountAccessStatus: 'ACTIVE',
        },
        include: {
          role: { include: { permissions: { include: { permission: true } } } },
          organization: true,
        },
      });
      if (!activeMembership) {
        const blocked = await this.prisma.organizationMembership.findFirst({ where: { userId: session.userId, organizationId: session.organizationId, accountAccessStatus: 'BLOCKED' }, select: { id: true } });
        if (blocked) throw new UnauthorizedException('ACCOUNT_BLOCKED');
        throw new UnauthorizedException('No active membership');
      }
      if (!activeMembership.organization || activeMembership.organization.status !== 'ACTIVE') {
        throw new UnauthorizedException('No active membership');
      }
      membership = activeMembership;
      role = membership.role?.key ?? null;
      permissions = membership.role?.permissions.map((rp) => rp.permission.key).filter((key) => !key.startsWith('platform.')) ?? [];
    } else {
      const platformRole = session.user.platformRole;
      if (!platformRole || platformRole.scope !== RoleScope.PLATFORM) {
        throw new UnauthorizedException('No active platform role');
      }
      role = platformRole.key;
      permissions = platformRole.permissions.map(({ permission }) => permission.key);
    }

    // rotate refresh token
    const newRefresh = randomToken(48);
    const rotated = await this.prisma.session.updateMany({
      where: { id: session.id, refreshTokenHash: hash, revokedAt: null, expiresAt: { gt: new Date() } },
      data: { refreshTokenHash: sha256(newRefresh), expiresAt: new Date(Date.now() + REFRESH_TTL * 1000) },
    });
    if (rotated.count !== 1) throw new UnauthorizedException('Invalid refresh token');

    const accessToken = signJwt(
      {
        sub: session.userId,
        email: session.user.email,
        orgId: membership?.organizationId ?? null,
        role,
        permissions,
        sid: session.id,
      },
      this.jwtSecret,
      ACCESS_TTL,
    );

    return { accessToken, refreshToken: newRefresh };
  }

  async logout(refreshToken: string | undefined, accessToken?: string) {
    // Logout may arrive concurrently with refresh after the access JWT expires.
    // Its signature still safely identifies the session to revoke; this token
    // is never accepted for authentication when expired.
    const payload = accessToken ? verifyJwt(accessToken, this.jwtSecret, { allowExpired: true }) : null;
    if (payload?.sid) {
      await this.prisma.session.updateMany({
        where: { id: payload.sid, userId: payload.sub, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    if (refreshToken) {
      await this.prisma.session.updateMany({
        where: { refreshTokenHash: sha256(refreshToken), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
  }

  async me(payload: JwtPayload) {
    if (!payload.sid) throw new UnauthorizedException('Invalid session token');
    const session = await this.prisma.session.findFirst({
      where: { id: payload.sid, userId: payload.sub, revokedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true },
    });
    if (!session) throw new UnauthorizedException('Session revoked or expired');

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        platformRole: {
          include: { permissions: { include: { permission: true } } },
        },
      },
    });
    if (!user || !user.isActive || user.deletedAt) {
      throw new UnauthorizedException('User not active');
    }

    if (payload.orgId === null) {
      if (
        !user.platformRole ||
        user.platformRole.scope !== RoleScope.PLATFORM
      ) {
        throw new UnauthorizedException('No active platform role');
      }
      return {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          avatarUrl: user.avatarUrl,
        },
        organization: null,
        role: user.platformRole.key,
        permissions: user.platformRole.permissions.map(({ permission }) => permission.key),
        mustChangePassword: user.mustChangePassword,
      };
    }

    const { membership, permissions } = await this.activeMembership(
      user.id,
      payload.orgId,
    );
    const subscription = await this.prisma.tenantSubscription.findUnique({
      where: { organizationId: membership.organizationId },
      include: { plan: { select: { entitlements: true } } },
    });
    const snapshotValues = subscription?.entitlements && typeof subscription.entitlements === 'object' && !Array.isArray(subscription.entitlements)
      ? subscription.entitlements as Record<string, unknown> : null;
    const catalogValues = subscription?.plan.entitlements && typeof subscription.plan.entitlements === 'object' && !Array.isArray(subscription.plan.entitlements)
      ? subscription.plan.entitlements as Record<string, unknown> : null;
    const entitlementValues = snapshotValues || catalogValues ? { ...(catalogValues ?? {}), ...(snapshotValues ?? {}) } : null;
    const configuredModules = Array.isArray(snapshotValues?.modules) ? snapshotValues.modules : catalogValues?.modules;
    const moduleKeys = Array.isArray(configuredModules) && configuredModules.every((module) => typeof module === 'string')
      ? [...configuredModules] as string[]
      : entitlementValues ? [] : undefined;
    if (moduleKeys && entitlementValues) {
      const booleanModules: Array<[string, string]> = [
        ['aiChatbot', 'ai-reporting'], ['assetManagement', 'asset-management'],
        ['employeeHelpdesk', 'employee-helpdesk'], ['trainingDevelopment', 'training-development'],
      ];
      for (const [flag, key] of booleanModules) if (entitlementValues[flag] === true && !moduleKeys.includes(key)) moduleKeys.push(key);
    }
    const planModules = moduleKeys;

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        avatarUrl: user.avatarUrl,
      },
      organization: {
        id: membership.organization.id,
        name: membership.organization.name,
        slug: membership.organization.slug,
      },
      role: membership.role?.key ?? null,
      permissions,
      planModules: Array.isArray(planModules) && planModules.every((module) => typeof module === 'string') ? planModules : null,
      mustChangePassword: user.mustChangePassword,
    };
  }

  async changeInitialPassword(accessToken: string, currentPassword: string, password: string, confirmPassword: string, meta: { ipAddress?: string; userAgent?: string } = {}) {
    if (password.length < 12) throw new BadRequestException('PASSWORD_TOO_SHORT');
    if (password !== confirmPassword) throw new BadRequestException('PASSWORDS_DO_NOT_MATCH');
    const payload = this.verifyAccessToken(accessToken);
    if (!payload?.sid) throw new UnauthorizedException('Unauthenticated');
    await this.prisma.$transaction(async (tx) => {
      const session = await tx.session.findFirst({ where: { id: payload.sid, userId: payload.sub, revokedAt: null, expiresAt: { gt: new Date() } } });
      const account = await tx.user.findFirst({ where: { id: payload.sub, isActive: true, deletedAt: null }, select: { id: true, passwordHash: true, mustChangePassword: true, temporaryPasswordExpiresAt: true } });
      if (!session || !account?.passwordHash || !account.mustChangePassword) throw new UnauthorizedException('FIRST_LOGIN_PASSWORD_CHANGE_NOT_REQUIRED');
      if (!account.temporaryPasswordExpiresAt || account.temporaryPasswordExpiresAt <= new Date()) throw new UnauthorizedException('TEMPORARY_CREDENTIAL_EXPIRED');
      if (!verifyPassword(currentPassword, account.passwordHash)) throw new UnauthorizedException('Invalid credentials');
      await tx.user.update({ where: { id: account.id }, data: { passwordHash: hashPassword(password), mustChangePassword: false, temporaryPasswordExpiresAt: null } });
      await tx.session.updateMany({ where: { userId: account.id, id: { not: session.id }, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.$executeRaw(Prisma.sql`UPDATE "PasswordResetToken" SET "usedAt" = NOW() WHERE "userId" = ${account.id} AND "usedAt" IS NULL`);
      await tx.auditLog.create({ data: { userId: account.id, organizationId: payload.orgId, action: 'auth.first_login_password_change', entityType: 'User', entityId: account.id, ipAddress: meta.ipAddress, userAgent: meta.userAgent, newValues: { completed: true } as Prisma.InputJsonValue } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return { changed: true };
  }

  verifyAccessToken(token: string): JwtPayload | null {
    return verifyJwt(token, this.jwtSecret);
  }

  async register(_dto: { companyName: string; officialEmail: string; phone: string; country: string; industry: string; employeeCount: number; adminName: string; adminEmail: string; password: string; planKey: string }) {
    throw new GoneException('PAID_CHECKOUT_REQUIRED');
  }

  async verifyEmail(token: string) {
    const tokenHash = sha256(token);

    // Look up the invitation by hashed token
    const invitation = await this.prisma.organizationInvitation.findUnique({
      where: { tokenHash },
      include: { organization: true, role: true },
    });

    if (!invitation) throw new BadRequestException('Invalid verification token');
    if (invitation.role?.key === 'org_admin') throw new BadRequestException('PRIMARY_ADMIN_REQUIRES_MANUAL_PROVISIONING');
    if (invitation.status !== 'PENDING') throw new BadRequestException('Verification token is no longer valid');
    if (invitation.revokedAt) throw new BadRequestException('Verification token has been revoked');
    if (invitation.expiresAt < new Date()) throw new BadRequestException('Verification token has expired');

    // Verify the organization membership is still active
    const membership = await this.prisma.organizationMembership.findFirst({
      where: { organizationId: invitation.organizationId, isActive: true },
      include: { role: true },
    });
    if (!membership) throw new BadRequestException('No active organization membership');

    // Activate the user if they already exist; otherwise generate a password setup token
    let user = await this.prisma.user.findUnique({ where: { email: invitation.email } });

    if (user) {
      // User exists - just activate them
      await this.prisma.user.update({
        where: { id: user.id },
        data: { isActive: true },
      });
    } else {
      // User doesn't exist - create a password setup token
      const setupToken = randomToken(48);
      const setupTokenHash = sha256(setupToken);
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

      // Create user without password hash initially; they'll set password via setup endpoint
      user = await this.prisma.user.create({
        data: {
          email: invitation.email,
          passwordHash: null, // No password yet; will be set via setup token
          firstName: invitation.role?.name || 'New',
          lastName: 'Employee',
          isActive: false,
        },
      });

      // Record the setup token for audit
      await this.prisma.auditLog.create({
        data: {
          userId: invitation.invitedById,
          organizationId: invitation.organizationId,
          action: 'account.pending.creation',
          entityType: 'User',
          entityId: user.id,
          newValues: { email: invitation.email, status: 'pending_password_setup' } as Prisma.InputJsonValue,
        },
      });
    }

    // Revoke the used invitation token
    await this.prisma.organizationInvitation.update({
      where: { id: invitation.id },
      data: { status: 'REDEEMED', redeemedAt: new Date() },
    });

    return { verified: true, userId: user!.id, organizationId: invitation.organizationId };
  }

  async activateOrganizationInvite(token: string, password: string) {
    const tokenHash = sha256(token);
    const invitation = await this.prisma.organizationInvitation.findUnique({ where: { tokenHash }, include: { role: true } });
    if (!invitation || invitation.status !== 'PENDING' || invitation.revokedAt || invitation.expiresAt <= new Date()) {
      throw new BadRequestException('ACTIVATION_TOKEN_INVALID_OR_EXPIRED');
    }
    if (invitation.role?.key === 'org_admin') throw new BadRequestException('PRIMARY_ADMIN_REQUIRES_MANUAL_PROVISIONING');
    const user = await this.prisma.user.findUnique({ where: { email: invitation.email } });
    if (!user || user.passwordHash || user.isActive) throw new BadRequestException('ACCOUNT_NOT_AWAITING_ACTIVATION');
    await this.prisma.$transaction(async (tx) => {
      const current = await tx.organizationInvitation.findUnique({ where: { id: invitation.id } });
      if (!current || current.status !== 'PENDING' || current.revokedAt || current.expiresAt <= new Date()) throw new BadRequestException('ACTIVATION_TOKEN_INVALID_OR_EXPIRED');
      const consumed = await tx.organizationInvitation.updateMany({ where: { id: current.id, status: 'PENDING', redeemedAt: null, revokedAt: null, expiresAt: { gt: new Date() } }, data: { status: 'REDEEMED', redeemedAt: new Date() } });
      if (consumed.count !== 1) throw new BadRequestException('ACTIVATION_TOKEN_INVALID_OR_EXPIRED');
      await tx.user.update({ where: { id: user.id }, data: { passwordHash: hashPassword(password), isActive: true, emailVerified: true } });
      await tx.auditLog.create({ data: { userId: user.id, organizationId: current.organizationId, action: 'account.activated', entityType: 'User', entityId: user.id, newValues: { method: 'paid_onboarding_invitation' } as Prisma.InputJsonValue } });
    });
    return { activated: true };
  }
}
