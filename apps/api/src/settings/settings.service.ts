import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma, RoleScope } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { hashPassword, verifyPassword } from '../auth/crypto';
import { OrganizationSettingsDto } from './organization-settings.dto';
import { PersonalSettingsDto } from './personal-settings.dto';
import { PlatformSettingsDto } from './platform-settings.dto';

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  private async requirePlatformAdmin(role: string | null, userId: string) {
    if (role !== 'platform_admin') throw new ForbiddenException('Platform administrator access required');
    const user = await this.prisma.user.findFirst({
      where: { id: userId, isActive: true, deletedAt: null, platformRole: { key: 'platform_admin', scope: RoleScope.PLATFORM } },
      select: { id: true },
    });
    if (!user) throw new ForbiddenException('Active platform administrator access is required');
  }

  async getPlatformSettings(role: string | null, userId: string) {
    await this.requirePlatformAdmin(role, userId);
    const setting = await this.prisma.platformSetting.findUnique({ where: { key: 'platform' } });
    const value = setting?.value && typeof setting.value === 'object' && !Array.isArray(setting.value)
      ? { ...setting.value } as Record<string, unknown> : {};
    delete value.emailConfig;
    return value;
  }

  async updatePlatformSettings(role: string | null, userId: string, dto: PlatformSettingsDto) {
    await this.requirePlatformAdmin(role, userId);
    if (dto.emailConfig !== undefined) throw new BadRequestException('Email provider credentials must be configured through server environment settings');
    const current = await this.prisma.platformSetting.findUnique({ where: { key: 'platform' } });
    const currentValue = current?.value && typeof current.value === 'object' && !Array.isArray(current.value)
      ? current.value as Record<string, unknown> : {};
    const value = { ...currentValue, ...Object.fromEntries(Object.entries(dto).filter(([, item]) => item !== undefined)) };
    return this.prisma.$transaction(async (tx) => {
      const result = await tx.platformSetting.upsert({ where: { key: 'platform' }, create: { key: 'platform', value: value as Prisma.InputJsonValue, updatedBy: userId }, update: { value: value as Prisma.InputJsonValue, updatedBy: userId } });
      await tx.auditLog.create({ data: { userId, action: 'settings.platform.update', entityType: 'PlatformSetting', entityId: 'platform', oldValues: currentValue as Prisma.InputJsonValue, newValues: value as Prisma.InputJsonValue } });
      return result.value;
    });
  }

  private async getAuthorizedMembership(
    organizationId: string,
    userId: string,
  ) {
    const membership =
      await this.prisma.organizationMembership.findFirst({
        where: {
          userId,
          organizationId,
          isActive: true,
          organization: {
            deletedAt: null,
          },
        },
        include: {
          role: {
            include: {
              permissions: {
                include: {
                  permission: true,
                },
              },
            },
          },
          organization: {
            select: {
              id: true,
              name: true,
              settings: true,
            },
          },
        },
      });

    if (!membership) {
      throw new ForbiddenException(
        'No active organization membership',
      );
    }

    const isOrganizationAdmin =
      membership.role?.key === 'org_admin';

    const viewPermissions = new Set([
      'settings.organization.view', 'settings.hr.manage', 'hr:manage',
      'attendance.manage', 'attendance.view', 'leave.manage', 'leave.view',
      'payroll.view', 'payroll.manage.salary', 'recruitment.view.dashboard',
      'recruitment.manage.job-openings',
    ]);
    const hasHrPermission = membership.role?.permissions.some(
      (item) => viewPermissions.has(item.permission.key),
    ) ?? false;

    if (!isOrganizationAdmin && !hasHrPermission) {
      throw new ForbiddenException(
        'Insufficient permissions to manage organization settings',
      );
    }

    return membership;
  }

  private getSettingsObject(
    value: Prisma.JsonValue,
  ): Record<string, unknown> {
    if (
      value !== null &&
      typeof value === 'object' &&
      !Array.isArray(value)
    ) {
      return value as Record<string, unknown>;
    }

    return {};
  }

  async getOrganizationSettings(
    organizationId: string,
    userId: string,
    role: string | null,
  ) {
    if (role === 'platform_admin') throw new ForbiddenException('Use platform organization administration for tenant configuration');
    const membership = await this.getAuthorizedMembership(
      organizationId,
      userId,
    );

    const settings = this.getSettingsObject(
      membership.organization.settings,
    );

    const result = {
      organizationId: membership.organization.id,
      companyName:
        settings.companyName ?? membership.organization.name,
      timezone: settings.timezone ?? 'UTC',
      locale: settings.locale ?? 'en',
      branchManagement: settings.branchManagement ?? true,
      departmentManagement: settings.departmentManagement ?? true,
      designationManagement: settings.designationManagement ?? true,
      employeeConfiguration: settings.employeeConfiguration ?? true,
      workSchedules: settings.workSchedules ?? true,
      shiftManagement: settings.shiftManagement ?? true,
      attendancePolicies: settings.attendancePolicies ?? true,
      leavePolicies: settings.leavePolicies ?? true,
      holidayCalendar: settings.holidayCalendar ?? true,
      payrollConfiguration: settings.payrollConfiguration ?? true,
      recruitmentConfiguration:
        settings.recruitmentConfiguration ?? true,
      userInvitations: settings.userInvitations ?? true,
      rolePermissionManagement:
        settings.rolePermissionManagement ?? false,
      notificationConfiguration:
        settings.notificationConfiguration ?? true,
      organizationSecurity:
        settings.organizationSecurity ?? true,
      subscriptionBilling: settings.subscriptionBilling ?? true,
      auditLogs: settings.auditLogs ?? true,
    };
    if (membership.role?.key === 'org_admin') return result;
    const keys = new Set(membership.role?.permissions.map((item) => item.permission.key) ?? []);
    return {
      organizationId: result.organizationId,
      companyName: result.companyName,
      timezone: result.timezone,
      locale: result.locale,
      ...(keys.has('attendance.manage') || keys.has('attendance.view') ? { workSchedules: result.workSchedules, shiftManagement: result.shiftManagement, attendancePolicies: result.attendancePolicies } : {}),
      ...(keys.has('leave.manage') || keys.has('leave.view') ? { leavePolicies: result.leavePolicies, holidayCalendar: result.holidayCalendar } : {}),
      ...(keys.has('payroll.manage.salary') || keys.has('payroll.view') ? { payrollConfiguration: result.payrollConfiguration } : {}),
      ...(keys.has('recruitment.manage.job-openings') || keys.has('recruitment.view.dashboard') ? { recruitmentConfiguration: result.recruitmentConfiguration } : {}),
    };
  }

  async updateOrganizationSettings(
    organizationId: string,
    userId: string,
    role: string | null,
    dto: OrganizationSettingsDto,
  ) {
    if (role === 'platform_admin') throw new ForbiddenException('Use platform organization administration for tenant configuration');
    const membership = await this.getAuthorizedMembership(
      organizationId,
      userId,
    );

    const currentSettings = this.getSettingsObject(
      membership.organization.settings,
    );

    const isOrganizationAdmin = membership.role?.key === 'org_admin';
    const permissions = new Set(membership.role?.permissions.map((item) => item.permission.key) ?? []);
    const fieldPermissions: Record<string, string[]> = {
      workSchedules: ['attendance.manage', 'settings.attendance.manage'],
      shiftManagement: ['attendance.manage', 'settings.attendance.manage'],
      attendancePolicies: ['attendance.manage', 'settings.attendance.manage'],
      leavePolicies: ['leave.manage', 'settings.leave.manage'],
      holidayCalendar: ['leave.manage', 'settings.leave.manage'],
      payrollConfiguration: ['payroll.manage.salary', 'settings.payroll.manage'],
      recruitmentConfiguration: ['recruitment.manage.job-openings', 'settings.hr.manage'],
    };
    const updates = Object.fromEntries(Object.entries(dto).filter(([key, value]) => {
      if (value === undefined) return false;
      if (isOrganizationAdmin) return true;
      const allowed = fieldPermissions[key];
      if (!allowed || !allowed.some((permission) => permissions.has(permission))) {
        throw new ForbiddenException(`No permission to change organization setting: ${key}`);
      }
      return true;
    }));
    if (!isOrganizationAdmin && typeof dto.companyName === 'string') {
      throw new ForbiddenException('Only organization administrators can change the organization profile');
    }

    const updatedSettings = {
      ...currentSettings,
      ...updates,
    };

    const changedKeys = Object.keys(updates);
    const changedBefore = Object.fromEntries(changedKeys.map((key) => [key, currentSettings[key]]));
    const changedAfter = Object.fromEntries(changedKeys.map((key) => [key, updatedSettings[key]]));
    if (typeof dto.companyName === 'string') {
      changedBefore.companyName = membership.organization.name;
      changedAfter.companyName = dto.companyName;
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.organization.update({ where: { id: organizationId }, data: { name: isOrganizationAdmin && typeof dto.companyName === 'string' ? dto.companyName : undefined, settings: updatedSettings as Prisma.InputJsonValue } });
      await tx.auditLog.create({ data: { organizationId, userId, action: 'settings.organization.update', entityType: 'Organization', entityId: organizationId, oldValues: changedBefore as Prisma.InputJsonValue, newValues: changedAfter as Prisma.InputJsonValue } });
    });

    return this.getOrganizationSettings(
      organizationId,
      userId,
      role,
    );
  }

  async getPersonalSettings(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        firstName: true,
        lastName: true,
        phone: true,
        timeZone: true,
        locale: true,
        avatarUrl: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      throw new NotFoundException('Active user not found');
    }

    return {
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone ?? '',
      timeZone: user.timeZone,
      locale: user.locale,
      profilePhoto: user.avatarUrl,
    };
  }

  private async requireRoleManager(organizationId: string | null, userId: string) {
    if (!organizationId) throw new ForbiddenException('Organization context is required');
    const membership = await this.prisma.organizationMembership.findFirst({
      where: { organizationId, userId, isActive: true, organization: { deletedAt: null } },
      include: { role: { include: { permissions: { include: { permission: true } } } } },
    });
    if (!membership) throw new ForbiddenException('No active organization membership');
    const isAdmin = membership.role?.key === 'org_admin';
    const hasPermission = membership.role?.permissions.some(({ permission }) => ['roles.manage', 'settings.roles.manage'].includes(permission.key)) ?? false;
    if (!isAdmin && !hasPermission) throw new ForbiddenException('Role management permission required');
    return { organizationId, membership };
  }

  async getOrganizationRoles(organizationId: string | null, userId: string) {
    const { organizationId: tenantId } = await this.requireRoleManager(organizationId, userId);
    const roles = await this.prisma.role.findMany({
      where: { organizationId: tenantId, scope: RoleScope.ORGANIZATION },
      orderBy: [{ isSystem: 'asc' }, { name: 'asc' }],
      include: { permissions: { include: { permission: { select: { key: true } } } } },
    });
    return roles.map((role) => ({ id: role.id, name: role.name, key: role.key, isSystem: role.isSystem, permissionKeys: role.permissions.map((item) => item.permission.key) }));
  }

  async getOrganizationPermissions(organizationId: string | null, userId: string) {
    await this.requireRoleManager(organizationId, userId);
    return this.prisma.permission.findMany({
      where: { NOT: { key: { startsWith: 'platform.' } } },
      orderBy: [{ module: 'asc' }, { key: 'asc' }],
      select: { key: true, name: true, description: true, module: true, action: true },
    });
  }

  async updateOrganizationRolePermissions(organizationId: string | null, userId: string, roleId: string, permissionKeys: string[]) {
    const { organizationId: tenantId } = await this.requireRoleManager(organizationId, userId);
    const role = await this.prisma.role.findFirst({ where: { id: roleId, organizationId: tenantId, scope: RoleScope.ORGANIZATION } });
    if (!role) throw new NotFoundException('Organization role not found');
    if (role.isSystem) throw new ForbiddenException('Built-in roles cannot be edited');
    const keys = [...new Set(permissionKeys)];
    const permissions = await this.prisma.permission.findMany({ where: { key: { in: keys }, NOT: { key: { startsWith: 'platform.' } } }, select: { id: true, key: true } });
    if (permissions.length !== keys.length) throw new ForbiddenException('Unknown or platform-scoped permissions cannot be assigned');
    const previous = await this.prisma.rolePermission.findMany({ where: { roleId }, include: { permission: { select: { key: true } } } });
    return this.prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({ where: { roleId } });
      if (permissions.length) await tx.rolePermission.createMany({ data: permissions.map(({ id }) => ({ roleId, permissionId: id })) });
      await tx.auditLog.create({ data: { organizationId: tenantId, userId, action: 'settings.role.permissions.update', entityType: 'Role', entityId: roleId, oldValues: { permissionKeys: previous.map((item) => item.permission.key) }, newValues: { permissionKeys: keys } } });
      return { roleId, permissionKeys: keys };
    });
  }

  async updatePersonalSettings(
    userId: string,
    dto: PersonalSettingsDto,
    organizationId: string | null = null,
  ) {
    const user = await this.prisma.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        id: true,
        isActive: true,
        firstName: true,
        lastName: true,
        phone: true,
        timeZone: true,
        locale: true,
        avatarUrl: true,
      },
    });

    if (!user || !user.isActive) {
      throw new NotFoundException('Active user not found');
    }

    const updates = {
      firstName: dto.firstName,
      lastName: dto.lastName,
      phone: dto.phone,
      timeZone: dto.timeZone,
      locale: dto.locale,
      avatarUrl: dto.profilePhoto,
    };
    const changedFields = Object.keys(updates).filter((key) => updates[key as keyof typeof updates] !== undefined);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: updates });
      if (changedFields.length) {
        await tx.auditLog.create({
          data: {
            userId,
            organizationId,
            action: 'settings.personal.update',
            entityType: 'User',
            entityId: userId,
            newValues: { changedFields },
          },
        });
      }
    });

    return this.getPersonalSettings(userId);
  }

  async changePassword(
    userId: string,
    dto: {
      currentPassword: string;
      newPassword: string;
    },
    sessionId?: string,
  ) {
    if (!dto.currentPassword || !dto.newPassword || dto.newPassword.length < 12 ||
      !/[a-z]/.test(dto.newPassword) || !/[A-Z]/.test(dto.newPassword) ||
      !/\d/.test(dto.newPassword) || !/[^A-Za-z\d]/.test(dto.newPassword)) {
      throw new BadRequestException('Use at least 12 characters with lower-case, upper-case, number, and symbol characters');
    }

    const user = await this.prisma.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        id: true,
        passwordHash: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      throw new NotFoundException('Active user not found');
    }

    if (!user.passwordHash) {
      throw new UnauthorizedException(
        'No password is configured for this account',
      );
    }

    if (
      !verifyPassword(dto.currentPassword, user.passwordHash)
    ) {
      throw new UnauthorizedException(
        'Current password is incorrect',
      );
    }

    if (
      verifyPassword(dto.newPassword, user.passwordHash)
    ) {
      throw new ForbiddenException(
        'New password must be different from the current password',
      );
    }

    await this.prisma.user.update({
      where: {
        id: userId,
      },
      data: {
        passwordHash: hashPassword(dto.newPassword),
      },
    });

    await this.prisma.session.updateMany({
      where: { userId, revokedAt: null, ...(sessionId ? { id: { not: sessionId } } : {}) },
      data: { revokedAt: new Date() },
    });

    return {
      message: 'Password changed successfully',
    };
  }

  async listPersonalSessions(userId: string, currentSessionId?: string) {
    const now = new Date();
    const sessions = await this.prisma.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: now } },
      orderBy: { createdAt: 'desc' },
      select: { id: true, ipAddress: true, userAgent: true, createdAt: true, expiresAt: true },
    });
    return sessions.map((session) => ({ ...session, isCurrent: Boolean(currentSessionId && session.id === currentSessionId) }));
  }

  async revokePersonalSession(userId: string, sessionId: string) {
    const result = await this.prisma.session.updateMany({ where: { id: sessionId, userId, revokedAt: null }, data: { revokedAt: new Date() } });
    if (result.count !== 1) throw new NotFoundException('Active session not found');
    return { revoked: true };
  }

  async revokeOtherSessions(userId: string, currentSessionId?: string) {
    if (!currentSessionId) throw new BadRequestException('Sign in again to identify the current device securely');
    const result = await this.prisma.session.updateMany({ where: { userId, id: { not: currentSessionId }, revokedAt: null }, data: { revokedAt: new Date() } });
    return { revokedCount: result.count };
  }
}
