import { Injectable, NotFoundException, BadRequestException, ForbiddenException, ConflictException, HttpException, HttpStatus } from '@nestjs/common';
import { OrganizationStatus, Prisma, SubscriptionStatus, PublicDemoRequestStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { JwtPayload } from '../auth/crypto';
import { hashPassword, randomToken, sha256 } from '../auth/crypto';

@Injectable()
export class PlatformService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertAccess(user: JwtPayload, permission: string) {
    const dbUser = await this.prisma.user.findUnique({
      where: { id: user.sub },
      include: { platformRole: { include: { permissions: { include: { permission: true } } } } },
    });
    if (!dbUser || !dbUser.isActive) throw new ForbiddenException('Insufficient permissions');
    if (!dbUser.platformRole || dbUser.platformRole.scope !== 'PLATFORM') throw new ForbiddenException('Insufficient permissions');
    const permissions = dbUser.platformRole.permissions.map((rp) => rp.permission.key);
    if (!permissions.includes(permission)) throw new ForbiddenException('Insufficient permissions');
    return dbUser;
  }

  async listOrganizations(user: JwtPayload) {
    await this.assertAccess(user, 'platform.tenants.view');
    return this.prisma.organization.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { memberships: true, employeeProfiles: true } } },
    });
  }

  async getOrganization(user: JwtPayload, id: string) {
    await this.assertAccess(user, 'platform.tenants.view');
    const organization = await this.prisma.organization.findUnique({
      where: { id },
      include: { _count: { select: { memberships: true, employeeProfiles: true } } },
    });
    if (!organization) throw new NotFoundException('Organization not found');
    return organization;
  }

  async updateOrganizationStatus(user: JwtPayload, id: string, status: OrganizationStatus) {
    await this.assertAccess(user, 'platform.tenants.manage');
    if (!Object.values(OrganizationStatus).includes(status)) throw new BadRequestException('Invalid organization status');

    const existing = await this.prisma.organization.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Organization not found');

    const updated = await this.prisma.organization.update({
      where: { id },
      data: { status },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: user.sub,
        organizationId: id,
        action: 'platform.organization.status.update',
        entityType: 'Organization',
        entityId: id,
        oldValues: { status: existing.status } as Prisma.InputJsonValue,
        newValues: { status: updated.status } as Prisma.InputJsonValue,
      },
    });

    return updated;
  }
  private slugify(value: string): string {
    return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'organization';
  }

  private async uniqueSlug(name: string, requested?: string): Promise<string> {
    let base = this.slugify(requested || name);
    let slug = base;
    let attempt = 0;
    while (await this.prisma.organization.findUnique({ where: { slug } })) {
      attempt += 1;
      slug = `${base}-${attempt}`;
      if (attempt > 100) throw new ConflictException('Unable to generate a unique organization slug');
    }
    return slug;
  }

  async provisionOrganization(user: JwtPayload, dto: any) {
    await this.assertAccess(user, 'platform.tenants.manage');
    if (!dto?.name || !dto?.adminEmail) throw new BadRequestException('Organization name and admin email are required');

    const slug = await this.uniqueSlug(dto.name, dto.slug);
    const rawToken = randomToken();
    const tokenHash = sha256(rawToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const result = await this.prisma.$transaction(async (tx: any) => {
      const organization = await tx.organization.create({
        data: { name: dto.name, slug, status: 'ACTIVE' },
      });

      let role = await tx.role.findFirst({ where: { organizationId: organization.id, key: 'org_admin' } });
      if (!role) {
        role = await tx.role.create({
          data: { name: 'Organization Admin', key: 'org_admin', scope: 'ORGANIZATION', organizationId: organization.id, isSystem: true },
        });
      }

      const permissions = await tx.permission.findMany();
      await tx.rolePermission.createMany({
        data: permissions.map((permission: any) => ({ roleId: role.id, permissionId: permission.id })),
        skipDuplicates: true,
      });

      const invitation = await tx.organizationInvitation.create({
        data: {
          organizationId: organization.id,
          email: dto.adminEmail,
          roleId: role.id,
          tokenHash,
          expiresAt,
          invitedById: user.sub,
          status: 'PENDING',
        },
      });

      if (dto.planKey) {
        const plan = await tx.subscriptionPlan.findUnique({ where: { key: dto.planKey } });
        if (!plan) throw new NotFoundException('Subscription plan not found');
        await tx.tenantSubscription.create({
          data: { organizationId: organization.id, planId: plan.id, status: 'TRIAL', startsAt: new Date() },
        });
      }

      await tx.auditLog.create({
        data: {
          userId: user.sub,
          organizationId: organization.id,
          action: 'platform.organization.provision',
          entityType: 'Organization',
          entityId: organization.id,
          newValues: { name: organization.name, slug: organization.slug, adminEmail: dto.adminEmail } as Prisma.InputJsonValue,
        },
      });

      return { organization, invitation, role };
    });

    return { ...result, invitationToken: rawToken };
  }

  async createInvitation(user: JwtPayload, dto: any) {
    await this.assertAccess(user, 'platform.tenants.manage');

    const organization = await this.prisma.organization.findUnique({ where: { id: dto.organizationId } });
    if (!organization || organization.status !== 'ACTIVE') throw new BadRequestException('Organization is not active');

    let role = null;
    if (dto.roleId) {
      role = await this.prisma.role.findFirst({ where: { id: dto.roleId, organizationId: dto.organizationId, scope: 'ORGANIZATION' } });
      if (!role) throw new BadRequestException('Role does not belong to the organization');
    } else {
      role = await this.prisma.role.findFirst({ where: { organizationId: dto.organizationId, key: 'org_admin' } });
      if (!role) throw new NotFoundException('Default organization admin role not found');
    }

    const existingPending = await this.prisma.organizationInvitation.findFirst({
      where: { organizationId: dto.organizationId, email: dto.email, status: 'PENDING', expiresAt: { gt: new Date() } },
    });
    if (existingPending) throw new ConflictException('A pending invitation already exists for this email');

    const rawToken = randomToken();
    const tokenHash = sha256(rawToken);
    const expiresInDays = dto.expiresInDays || 7;
    const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);

    const invitation = await this.prisma.organizationInvitation.create({
      data: {
        organizationId: dto.organizationId,
        email: dto.email,
        roleId: role.id,
        tokenHash,
        expiresAt,
        invitedById: user.sub,
        status: 'PENDING',
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: user.sub,
        organizationId: dto.organizationId,
        action: 'platform.invitation.create',
        entityType: 'OrganizationInvitation',
        entityId: invitation.id,
        newValues: { email: dto.email, roleId: role.id } as Prisma.InputJsonValue,
      },
    });

    return { invitation, invitationToken: rawToken };
  }

  async acceptInvitation(dto: any) {
    if (!dto?.token || !dto?.password) throw new BadRequestException('Token and password are required');
    const tokenHash = sha256(dto.token);
    const invitation = await this.prisma.organizationInvitation.findUnique({
      where: { tokenHash },
      include: { organization: true, role: true },
    });
    if (!invitation) throw new BadRequestException('Invalid invitation token');
    if (invitation.status !== 'PENDING') throw new BadRequestException('Invitation is no longer pending');
    if (invitation.expiresAt < new Date()) {
      await this.prisma.organizationInvitation.update({ where: { id: invitation.id }, data: { status: 'EXPIRED' } });
      throw new BadRequestException('Invitation has expired');
    }
    if (!invitation.organization || invitation.organization.status !== 'ACTIVE') throw new BadRequestException('Organization is not active');

    const result = await this.prisma.$transaction(async (tx: any) => {
      let user = await tx.user.findUnique({ where: { email: invitation.email } });
      if (!user) {
        user = await tx.user.create({
          data: {
            email: invitation.email,
            passwordHash: hashPassword(dto.password),
            firstName: dto.firstName || 'Organization',
            lastName: dto.lastName || 'Admin',
            isActive: true,
          },
        });
      } else {
        await tx.user.update({
          where: { id: user.id },
          data: { passwordHash: hashPassword(dto.password), isActive: true },
        });
      }

      await tx.organizationMembership.upsert({
        where: { userId_organizationId: { userId: user.id, organizationId: invitation.organizationId } },
        update: { roleId: invitation.roleId, isActive: true },
        create: { userId: user.id, organizationId: invitation.organizationId, roleId: invitation.roleId, isActive: true },
      });

      await tx.organizationInvitation.update({
        where: { id: invitation.id },
        data: { status: 'REDEEMED', redeemedAt: new Date() },
      });

      await tx.auditLog.create({
        data: {
          userId: user.id,
          organizationId: invitation.organizationId,
          action: 'platform.invitation.accept',
          entityType: 'OrganizationInvitation',
          entityId: invitation.id,
          newValues: { email: invitation.email } as Prisma.InputJsonValue,
        },
      });

      return { user, organization: invitation.organization };
    });

    return result;
  }

  async revokeInvitation(user: JwtPayload, id: string, reason?: string) {
    await this.assertAccess(user, 'platform.tenants.manage');
    const invitation = await this.prisma.organizationInvitation.findUnique({ where: { id } });
    if (!invitation) throw new NotFoundException('Invitation not found');
    if (invitation.status !== 'PENDING') throw new BadRequestException('Only pending invitations can be revoked');

    const updated = await this.prisma.organizationInvitation.update({
      where: { id },
      data: { status: 'REVOKED', revokedAt: new Date() },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: user.sub,
        organizationId: invitation.organizationId,
        action: 'platform.invitation.revoke',
        entityType: 'OrganizationInvitation',
        entityId: id,
        newValues: { reason: reason || null } as Prisma.InputJsonValue,
      },
    });

    return updated;
  }

  async listInvitations(user: JwtPayload, organizationId?: string) {
    await this.assertAccess(user, 'platform.tenants.view');
    const where: any = {};
    if (organizationId) where.organizationId = organizationId;
    return this.prisma.organizationInvitation.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: { organization: { select: { id: true, name: true, slug: true } }, role: { select: { id: true, name: true, key: true } } },
    });
  }

  private demoRateLimits = new Map<string, number[]>();

  private checkDemoRateLimit(ip: string) {
    const now = Date.now();
    const windowMs = 15 * 60 * 1000;
    const max = 5;
    const entries = (this.demoRateLimits.get(ip) || []).filter((ts) => now - ts < windowMs);
    if (entries.length >= max) throw new HttpException('Too many demo requests', HttpStatus.TOO_MANY_REQUESTS);
    entries.push(now);
    this.demoRateLimits.set(ip, entries);
  }

  async createDemoRequest(dto: any, ip?: string, userAgent?: string) {
    if (!dto?.name || !dto?.email || !dto?.company) throw new BadRequestException('Name, email and company are required');
    this.checkDemoRateLimit(ip || 'unknown');
    const request = await this.prisma.publicDemoRequest.create({
      data: { name: dto.name, email: dto.email, company: dto.company, phone: dto.phone, message: dto.message, ipAddress: ip, userAgent, status: PublicDemoRequestStatus.NEW },
    });
    await this.prisma.auditLog.create({
      data: { action: 'platform.demo_request.create', entityType: 'PublicDemoRequest', entityId: request.id, newValues: { name: dto.name, email: dto.email, company: dto.company } as Prisma.InputJsonValue },
    });
    return request;
  }

  async listDemoRequests(user: JwtPayload) {
    await this.assertAccess(user, 'platform.tenants.view');
    return this.prisma.publicDemoRequest.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async updateDemoRequestStatus(user: JwtPayload, id: string, status: string) {
    await this.assertAccess(user, 'platform.tenants.manage');
    const allowed = ['NEW', 'REVIEWED', 'CONVERTED', 'REJECTED'];
    if (!allowed.includes(status)) throw new BadRequestException('Invalid demo request status');
    const existing = await this.prisma.publicDemoRequest.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Demo request not found');
    const updated = await this.prisma.publicDemoRequest.update({ where: { id }, data: { status: status as PublicDemoRequestStatus } });
    await this.prisma.auditLog.create({
      data: { userId: user.sub, action: 'platform.demo_request.status.update', entityType: 'PublicDemoRequest', entityId: id, oldValues: { status: existing.status } as Prisma.InputJsonValue, newValues: { status: updated.status } as Prisma.InputJsonValue },
    });
    return updated;
  }

  async listPlans() {
    return this.prisma.subscriptionPlan.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
  }

  async createPlan(user: JwtPayload, dto: any) {
    await this.assertAccess(user, 'platform.tenants.manage');
    const existing = await this.prisma.subscriptionPlan.findUnique({ where: { key: dto.key } });
    if (existing) throw new ConflictException('Subscription plan key already exists');
    const plan = await this.prisma.subscriptionPlan.create({
      data: { key: dto.key, name: dto.name, description: dto.description, isActive: dto.isActive ?? true },
    });
    await this.prisma.auditLog.create({
      data: { userId: user.sub, action: 'platform.plan.create', entityType: 'SubscriptionPlan', entityId: plan.id, newValues: { key: plan.key } as Prisma.InputJsonValue },
    });
    return plan;
  }

  async updatePlan(user: JwtPayload, id: string, dto: any) {
    await this.assertAccess(user, 'platform.tenants.manage');
    const existing = await this.prisma.subscriptionPlan.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Subscription plan not found');
    const updated = await this.prisma.subscriptionPlan.update({
      where: { id },
      data: { name: dto.name ?? existing.name, description: dto.description ?? existing.description, isActive: dto.isActive ?? existing.isActive },
    });
    await this.prisma.auditLog.create({
      data: { userId: user.sub, action: 'platform.plan.update', entityType: 'SubscriptionPlan', entityId: id, oldValues: { name: existing.name } as Prisma.InputJsonValue, newValues: { name: updated.name } as Prisma.InputJsonValue },
    });
    return updated;
  }

  async getOrganizationSubscription(user: JwtPayload, organizationId: string) {
    await this.assertAccess(user, 'platform.tenants.view');
    const subscription = await this.prisma.tenantSubscription.findUnique({ where: { organizationId }, include: { plan: true } });
    if (!subscription) throw new NotFoundException('Subscription not found');
    return subscription;
  }

  async assignSubscription(user: JwtPayload, organizationId: string, dto: any) {
    await this.assertAccess(user, 'platform.tenants.manage');
    const organization = await this.prisma.organization.findUnique({ where: { id: organizationId } });
    if (!organization) throw new NotFoundException('Organization not found');
    const plan = await this.prisma.subscriptionPlan.findUnique({ where: { key: dto.planKey } });
    if (!plan) throw new NotFoundException('Subscription plan not found');

    const subscription = await this.prisma.tenantSubscription.upsert({
      where: { organizationId },
      update: { planId: plan.id, status: dto.status || 'TRIAL', trialEndsAt: dto.trialEndsAt ? new Date(dto.trialEndsAt) : undefined },
      create: { organizationId, planId: plan.id, status: dto.status || 'TRIAL', startsAt: new Date(), trialEndsAt: dto.trialEndsAt ? new Date(dto.trialEndsAt) : undefined },
    });

    await this.prisma.auditLog.create({
      data: { userId: user.sub, organizationId, action: 'platform.subscription.assign', entityType: 'TenantSubscription', entityId: subscription.id, newValues: { planKey: plan.key, status: subscription.status } as Prisma.InputJsonValue },
    });

    return subscription;
  }

  async updateSubscriptionStatus(user: JwtPayload, organizationId: string, status: string) {
    await this.assertAccess(user, 'platform.tenants.manage');
    const allowed = Object.values(SubscriptionStatus);
    if (!allowed.includes(status as SubscriptionStatus)) throw new BadRequestException('Invalid subscription status');
    const existing = await this.prisma.tenantSubscription.findUnique({ where: { organizationId } });
    if (!existing) throw new NotFoundException('Subscription not found');
    const updated = await this.prisma.tenantSubscription.update({ where: { organizationId }, data: { status: status as SubscriptionStatus } });
    await this.prisma.auditLog.create({
      data: { userId: user.sub, organizationId, action: 'platform.subscription.status.update', entityType: 'TenantSubscription', entityId: updated.id, oldValues: { status: existing.status } as Prisma.InputJsonValue, newValues: { status: updated.status } as Prisma.InputJsonValue },
    });
    return updated;
  }

  async getPlatformMe(user: JwtPayload) {
    const dbUser = await this.assertAccess(user, 'platform.tenants.view');
    return {
      id: dbUser.id,
      email: dbUser.email,
      firstName: dbUser.firstName,
      lastName: dbUser.lastName,
      platformPermissions: dbUser.platformRole!.permissions.map((rp) => rp.permission.key),
    };
  }

  async getOverview(user: JwtPayload) {
    await this.assertAccess(user, 'platform.tenants.view');
    const [
      totalOrganizations,
      activeOrganizations,
      suspendedOrganizations,
      pendingDemoRequests,
      activeSubscriptions,
      availablePlans,
      recentOrganizations,
      recentDemoRequests,
      recentActivities,
    ] = await Promise.all([
      this.prisma.organization.count(),
      this.prisma.organization.count({ where: { status: 'ACTIVE' } }),
      this.prisma.organization.count({ where: { status: 'SUSPENDED' } }),
      this.prisma.publicDemoRequest.count({ where: { status: PublicDemoRequestStatus.NEW } }),
      this.prisma.tenantSubscription.count({ where: { status: 'ACTIVE' } }),
      this.prisma.subscriptionPlan.count({ where: { isActive: true } }),
      this.prisma.organization.findMany({ orderBy: { createdAt: 'desc' }, take: 5, include: { _count: { select: { memberships: true, employeeProfiles: true } } } }),
      this.prisma.publicDemoRequest.findMany({ orderBy: { createdAt: 'desc' }, take: 5 }),
      this.prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 10 }),
    ]);

    return {
      totalOrganizations,
      activeOrganizations,
      suspendedOrganizations,
      pendingDemoRequests,
      activeSubscriptions,
      availablePlans,
      recentOrganizations,
      recentDemoRequests,
      recentActivities,
    };
  }

  async listAuditLogs(user: JwtPayload, query: any) {
    await this.assertAccess(user, 'platform.tenants.view');
    const page = Math.max(1, Number(query?.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(query?.pageSize) || 20));
    const skip = (page - 1) * pageSize;
    const where: any = {};
    if (query?.organizationId) where.organizationId = query.organizationId;
    if (query?.action) where.action = { contains: query.action, mode: 'insensitive' };
    if (query?.entityType) where.entityType = { contains: query.entityType, mode: 'insensitive' };
    if (query?.search) {
      where.OR = [
        { action: { contains: query.search, mode: 'insensitive' } },
        { entityType: { contains: query.search, mode: 'insensitive' } },
        { entityId: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    const [data, total] = await Promise.all([
      this.prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: pageSize }),
      this.prisma.auditLog.count({ where }),
    ]);
    return { data, meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) } };
  }

  async listPlatformRoles(user: JwtPayload) {
    await this.assertAccess(user, 'platform.users.view');
    return this.prisma.role.findMany({ where: { scope: 'PLATFORM', organizationId: null }, orderBy: { name: 'asc' }, include: { permissions: { include: { permission: true } } } });
  }

  private platformUserSelect() {
    return {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      avatarUrl: true,
      timeZone: true,
      locale: true,
      isActive: true,
      lastLoginAt: true,
      createdAt: true,
      updatedAt: true,
      platformRoleId: true,
      platformRole: { select: { id: true, key: true, name: true, scope: true } },
    };
  }

  async listPlatformUsers(user: JwtPayload, query: any) {
    await this.assertAccess(user, 'platform.users.view');
    const page = Math.max(1, Number(query?.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(query?.pageSize) || 20));
    const skip = (page - 1) * pageSize;
    const where: any = { platformRoleId: { not: null }, platformRole: { scope: 'PLATFORM' } };
    if (query?.search) {
      where.OR = [
        { email: { contains: query.search, mode: 'insensitive' } },
        { firstName: { contains: query.search, mode: 'insensitive' } },
        { lastName: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    const [data, total] = await Promise.all([
      this.prisma.user.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: pageSize, select: this.platformUserSelect() }),
      this.prisma.user.count({ where }),
    ]);
    return { data, meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) } };
  }

  async getPlatformUser(user: JwtPayload, id: string) {
    await this.assertAccess(user, 'platform.users.view');
    const dbUser = await this.prisma.user.findFirst({ where: { id, platformRoleId: { not: null }, platformRole: { scope: 'PLATFORM' } }, select: this.platformUserSelect() });
    if (!dbUser) throw new NotFoundException('Platform user not found');
    return dbUser;
  }

  async updatePlatformUser(user: JwtPayload, id: string, dto: any) {
    await this.assertAccess(user, 'platform.users.manage');
    const existing = await this.prisma.user.findFirst({ where: { id, platformRoleId: { not: null }, platformRole: { scope: 'PLATFORM' } } });
    if (!existing) throw new NotFoundException('Platform user not found');

    const data: any = {};
    if (dto.firstName !== undefined) data.firstName = dto.firstName;
    if (dto.lastName !== undefined) data.lastName = dto.lastName;
    if (dto.phone !== undefined) data.phone = dto.phone;
    if (dto.avatarUrl !== undefined) data.avatarUrl = dto.avatarUrl;
    if (dto.timeZone !== undefined) data.timeZone = dto.timeZone;
    if (dto.locale !== undefined) data.locale = dto.locale;

    if (dto.platformRoleId !== undefined) {
      const role = await this.prisma.role.findUnique({ where: { id: dto.platformRoleId } });
      if (!role || role.scope !== 'PLATFORM' || role.organizationId !== null) throw new BadRequestException('Invalid platform role');
      data.platformRoleId = dto.platformRoleId;
    }

    const updated = await this.prisma.user.update({ where: { id }, data, select: this.platformUserSelect() });

    await this.prisma.auditLog.create({
      data: {
        userId: user.sub,
        action: 'platform.user.update',
        entityType: 'User',
        entityId: id,
        oldValues: { firstName: existing.firstName, lastName: existing.lastName, platformRoleId: existing.platformRoleId } as Prisma.InputJsonValue,
        newValues: { firstName: updated.firstName, lastName: updated.lastName, platformRoleId: updated.platformRoleId } as Prisma.InputJsonValue,
      },
    });

    return updated;
  }

  async updatePlatformUserStatus(user: JwtPayload, id: string, isActive: boolean) {
    await this.assertAccess(user, 'platform.users.manage');
    if (id === user.sub && !isActive) throw new BadRequestException('You cannot deactivate your own platform account');

    const existing = await this.prisma.user.findFirst({ where: { id, platformRoleId: { not: null }, platformRole: { scope: 'PLATFORM' } } });
    if (!existing) throw new NotFoundException('Platform user not found');

    if (!isActive && existing.isActive) {
      const activeCount = await this.prisma.user.count({ where: { isActive: true, platformRoleId: { not: null }, platformRole: { scope: 'PLATFORM' } } });
      if (activeCount <= 1) throw new BadRequestException('Cannot deactivate the last active platform administrator');
    }

    const updated = await this.prisma.user.update({ where: { id }, data: { isActive }, select: this.platformUserSelect() });

    await this.prisma.auditLog.create({
      data: {
        userId: user.sub,
        action: isActive ? 'platform.user.activate' : 'platform.user.deactivate',
        entityType: 'User',
        entityId: id,
        oldValues: { isActive: existing.isActive } as Prisma.InputJsonValue,
        newValues: { isActive: updated.isActive } as Prisma.InputJsonValue,
      },
    });

    return updated;
  }

  private platformInvitationRateLimits = new Map<string, number[]>();

  private checkPlatformInvitationRateLimit(key: string, max: number) {
    const now = Date.now();
    const windowMs = 15 * 60 * 1000;
    const entries = (this.platformInvitationRateLimits.get(key) || []).filter((ts) => now - ts < windowMs);
    if (entries.length >= max) throw new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS);
    entries.push(now);
    this.platformInvitationRateLimits.set(key, entries);
  }

  async listPlatformInvitations(user: JwtPayload, query: any) {
    await this.assertAccess(user, 'platform.users.view');
    const page = Math.max(1, Number(query?.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(query?.pageSize) || 20));
    const skip = (page - 1) * pageSize;
    const where: any = {};
    if (query?.email) where.email = { contains: String(query.email).toLowerCase(), mode: 'insensitive' };
    if (query?.status) where.status = query.status;
    const [data, total] = await Promise.all([
      this.prisma.platformInvitation.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
        include: { platformRole: { select: { id: true, key: true, name: true } }, invitedBy: { select: { id: true, email: true, firstName: true, lastName: true } } },
      }),
      this.prisma.platformInvitation.count({ where }),
    ]);
    return { data, meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) } };
  }

  async createPlatformInvitation(user: JwtPayload, dto: any) {
    await this.assertAccess(user, 'platform.users.manage');
    if (process.env.NODE_ENV === 'production') {
      throw new BadRequestException('Platform invitation email delivery is not configured');
    }

    const email = String(dto.email || '').trim().toLowerCase();
    if (!email) throw new BadRequestException('Email is required');

    const role = await this.prisma.role.findUnique({ where: { id: dto.platformRoleId } });
    if (!role || role.scope !== 'PLATFORM' || role.organizationId !== null) throw new BadRequestException('Invalid platform role');

    const existingPending = await this.prisma.platformInvitation.findFirst({
      where: { email, status: 'PENDING', expiresAt: { gt: new Date() } },
    });
    if (existingPending) throw new ConflictException('A pending platform invitation already exists for this email');

    const rawToken = randomToken();
    const tokenHash = sha256(rawToken);
    const expiresInDays = dto.expiresInDays || 7;
    const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);

    const invitation = await this.prisma.platformInvitation.create({
      data: {
        email,
        platformRoleId: role.id,
        tokenHash,
        expiresAt,
        invitedById: user.sub,
        status: 'PENDING',
      },
      include: { platformRole: { select: { id: true, key: true, name: true } } },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: user.sub,
        action: 'platform.invitation.create',
        entityType: 'PlatformInvitation',
        entityId: invitation.id,
        newValues: { email, platformRoleId: role.id } as Prisma.InputJsonValue,
      },
    });

    return { invitation, invitationToken: rawToken };
  }

  async revokePlatformInvitation(user: JwtPayload, id: string, reason?: string) {
    await this.assertAccess(user, 'platform.users.manage');
    const invitation = await this.prisma.platformInvitation.findUnique({ where: { id } });
    if (!invitation) throw new NotFoundException('Platform invitation not found');
    if (invitation.status !== 'PENDING') throw new BadRequestException('Only pending invitations can be revoked');

    const updated = await this.prisma.platformInvitation.update({
      where: { id },
      data: { status: 'REVOKED', revokedAt: new Date() },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: user.sub,
        action: 'platform.invitation.revoke',
        entityType: 'PlatformInvitation',
        entityId: id,
        newValues: { reason: reason || null } as Prisma.InputJsonValue,
      },
    });

    return updated;
  }

  async validatePlatformInvitation(token: string) {
    this.checkPlatformInvitationRateLimit('validate:' + (token ? token.slice(0, 8) : 'unknown'), 20);
    const tokenHash = sha256(token);
    const invitation = await this.prisma.platformInvitation.findUnique({
      where: { tokenHash },
      include: { platformRole: { select: { id: true, key: true, name: true, scope: true } } },
    });
    if (!invitation) throw new BadRequestException('Invalid invitation');
    if (invitation.status !== 'PENDING') throw new BadRequestException('Invitation is no longer valid');
    if (invitation.revokedAt) throw new BadRequestException('Invitation has been revoked');
    if (invitation.expiresAt < new Date()) {
      await this.prisma.platformInvitation.update({ where: { id: invitation.id }, data: { status: 'EXPIRED' } }).catch(() => undefined);
      throw new BadRequestException('Invitation has expired');
    }
    if (!invitation.platformRole || invitation.platformRole.scope !== 'PLATFORM') throw new BadRequestException('Invalid invitation role');

    return {
      email: invitation.email,
      role: { id: invitation.platformRole.id, key: invitation.platformRole.key, name: invitation.platformRole.name },
      expiresAt: invitation.expiresAt,
    };
  }

  async acceptPlatformInvitation(dto: any) {
    this.checkPlatformInvitationRateLimit('accept:' + (dto?.token ? String(dto.token).slice(0, 8) : 'unknown'), 10);
    if (dto.password !== dto.confirmPassword) throw new BadRequestException('Passwords do not match');

    const tokenHash = sha256(dto.token);
    const invitation = await this.prisma.platformInvitation.findUnique({
      where: { tokenHash },
      include: { platformRole: true },
    });
    if (!invitation) throw new BadRequestException('Invalid invitation');
    if (invitation.status !== 'PENDING') throw new BadRequestException('Invitation is no longer valid');
    if (invitation.revokedAt) throw new BadRequestException('Invitation has been revoked');
    if (invitation.expiresAt < new Date()) {
      await this.prisma.platformInvitation.update({ where: { id: invitation.id }, data: { status: 'EXPIRED' } }).catch(() => undefined);
      throw new BadRequestException('Invitation has expired');
    }
    if (!invitation.platformRole || invitation.platformRole.scope !== 'PLATFORM') throw new BadRequestException('Invalid invitation role');

    const result = await this.prisma.$transaction(async (tx: any) => {
      const existingUser = await tx.user.findUnique({ where: { email: invitation.email } });
      if (existingUser) throw new ConflictException('An account with this email already exists');

      const user = await tx.user.create({
        data: {
          email: invitation.email,
          passwordHash: hashPassword(dto.password),
          firstName: dto.firstName || 'Platform',
          lastName: dto.lastName || 'Administrator',
          isActive: true,
          platformRoleId: invitation.platformRoleId,
        },
      });

      const updated = await tx.platformInvitation.updateMany({
        where: { id: invitation.id, status: 'PENDING', redeemedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
        data: { status: 'REDEEMED', redeemedAt: new Date() },
      });
      if (updated.count !== 1) throw new ConflictException('Invitation has already been used');

      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: 'platform.invitation.accept',
          entityType: 'PlatformInvitation',
          entityId: invitation.id,
          newValues: { email: invitation.email } as Prisma.InputJsonValue,
        },
      });

      return user;
    });

    return { id: result.id, email: result.email };
  }

}
