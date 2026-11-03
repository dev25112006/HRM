import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { verifyPassword, signJwt, verifyJwt, randomToken, sha256, JwtPayload } from './crypto';

const ACCESS_TTL = 15 * 60;
const REFRESH_TTL = 7 * 24 * 60 * 60;

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  private get jwtSecret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error('JWT_SECRET environment variable is not set');
    return secret;
  }

  async validateCredentials(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.passwordHash || !user.isActive) throw new UnauthorizedException('Invalid credentials');
    if (!verifyPassword(password, user.passwordHash)) throw new UnauthorizedException('Invalid credentials');
    return user;
  }

  private async activeMembership(userId: string) {
    const membership = await this.prisma.organizationMembership.findFirst({
      where: { userId, isActive: true },
      include: { role: { include: { permissions: { include: { permission: true } } } }, organization: true },
      orderBy: { joinedAt: 'asc' },
    });
    if (!membership || !membership.organization) throw new UnauthorizedException('No active organization membership');
    const permissions = membership.role?.permissions.map((rp) => rp.permission.key) ?? [];
    return { membership, permissions };
  }

  async login(email: string, password: string, meta: { ipAddress?: string; userAgent?: string }) {
    const user = await this.validateCredentials(email, password);
    const { membership, permissions } = await this.activeMembership(user.id);

    const accessToken = signJwt(
      {
        sub: user.id,
        email: user.email,
        orgId: membership.organizationId,
        role: membership.role?.key ?? null,
        permissions,
      },
      this.jwtSecret,
      ACCESS_TTL,
    );

    const refreshToken = randomToken(48);
    const session = await this.prisma.session.create({
      data: {
        userId: user.id,
        organizationId: membership.organizationId,
        refreshTokenHash: sha256(refreshToken),
        expiresAt: new Date(Date.now() + REFRESH_TTL * 1000),
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      },
    });

    return {
      accessToken,
      refreshToken,
      user: { id: user.id, email: user.email, firstName: user.firstName, lastName: user.lastName },
      organization: { id: membership.organization.id, name: membership.organization.name, slug: membership.organization.slug },
      permissions,
      sessionId: session.id,
    };
  }

  async refresh(refreshToken: string) {
    const hash = sha256(refreshToken);
    const session = await this.prisma.session.findFirst({
      where: { refreshTokenHash: hash, revokedAt: null },
      include: { user: true },
    });
    if (!session || session.expiresAt < new Date() || !session.user.isActive) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const membership = await this.prisma.organizationMembership.findFirst({
      where: { userId: session.userId, organizationId: session.organizationId ?? undefined, isActive: true },
      include: { role: { include: { permissions: { include: { permission: true } } } }, organization: true },
    });
    if (!membership || !membership.organization) throw new UnauthorizedException('No active membership');

    const permissions = membership.role?.permissions.map((rp) => rp.permission.key) ?? [];

    // rotate refresh token
    const newRefresh = randomToken(48);
    await this.prisma.session.update({
      where: { id: session.id },
      data: { refreshTokenHash: sha256(newRefresh), expiresAt: new Date(Date.now() + REFRESH_TTL * 1000) },
    });

    const accessToken = signJwt(
      {
        sub: session.userId,
        email: session.user.email,
        orgId: membership.organizationId,
        role: membership.role?.key ?? null,
        permissions,
      },
      this.jwtSecret,
      ACCESS_TTL,
    );

    return { accessToken, refreshToken: newRefresh };
  }

  async logout(refreshToken: string | undefined) {
    if (!refreshToken) return;
    const hash = sha256(refreshToken);
    await this.prisma.session.updateMany({
      where: { refreshTokenHash: hash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async me(payload: JwtPayload) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        avatarUrl: true,
        isActive: true,
      },
    });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User not active');
    }

    const { membership, permissions } = await this.activeMembership(user.id);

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
    };
  }

  verifyAccessToken(token: string): JwtPayload | null {
    return verifyJwt(token, this.jwtSecret);
  }
}
