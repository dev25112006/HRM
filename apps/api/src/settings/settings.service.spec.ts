import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from './settings.service';

describe('SettingsService role boundaries', () => {
  let prisma: {
    organizationMembership: { findFirst: jest.Mock };
    organization: { update: jest.Mock };
    platformSetting: { findUnique: jest.Mock; upsert: jest.Mock };
    role: { findFirst: jest.Mock; findMany: jest.Mock };
    permission: { findMany: jest.Mock };
    rolePermission: { findMany: jest.Mock; deleteMany: jest.Mock; createMany: jest.Mock };
    user: { findFirst: jest.Mock; findUnique: jest.Mock; update: jest.Mock };
    session: { findMany: jest.Mock; updateMany: jest.Mock };
    auditLog: { create: jest.Mock };
    $transaction: jest.Mock;
  };
  let service: SettingsService;

  beforeEach(() => {
    prisma = {
      organizationMembership: { findFirst: jest.fn() },
      organization: { update: jest.fn() },
      platformSetting: { findUnique: jest.fn(), upsert: jest.fn() },
      role: { findFirst: jest.fn(), findMany: jest.fn() },
      permission: { findMany: jest.fn() },
      rolePermission: { findMany: jest.fn(), deleteMany: jest.fn(), createMany: jest.fn() },
      user: { findFirst: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
      session: { findMany: jest.fn().mockResolvedValue([]), updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      auditLog: { create: jest.fn() },
      $transaction: jest.fn(async (callback: (tx: unknown) => unknown) => callback(prisma)),
    };
    service = new SettingsService(prisma as unknown as PrismaService);
  });

  it('rejects non-platform roles from global configuration', async () => {
    await expect(service.getPlatformSettings('org_admin', 'user-1')).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.platformSetting.findUnique).not.toHaveBeenCalled();
  });

  it('persists and audits platform configuration only for a platform admin', async () => {
    prisma.user.findFirst.mockResolvedValue({ id: 'root-user' });
    prisma.platformSetting.findUnique.mockResolvedValue(null);
    prisma.platformSetting.upsert.mockResolvedValue({ value: { companyName: 'People Pilot' } });
    prisma.auditLog.create.mockResolvedValue({});
    await expect(service.updatePlatformSettings('platform_admin', 'root-user', { companyName: 'People Pilot' })).resolves.toEqual({ companyName: 'People Pilot' });
    expect(prisma.platformSetting.upsert).toHaveBeenCalled();
    expect(prisma.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ action: 'settings.platform.update', userId: 'root-user' }) }));
  });

  it('does not allow an HR manager to query an organization without a permissioned membership', async () => {
    prisma.organizationMembership.findFirst.mockResolvedValue({ role: { key: 'hr_manager', permissions: [] }, organization: { id: 'org-b', name: 'Other', settings: {} } });
    await expect(service.getOrganizationSettings('org-b', 'hr-user', 'hr_manager')).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.organizationMembership.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: 'hr-user', organizationId: 'org-b', isActive: true, organization: { deletedAt: null } } }));
  });

  it('limits HR manager writes to a field backed by the assigned permission', async () => {
    prisma.organizationMembership.findFirst.mockResolvedValue({ role: { key: 'hr_manager', permissions: [{ permission: { key: 'leave.manage' } }] }, organization: { id: 'org-a', name: 'Acme', settings: { leavePolicies: true, payrollConfiguration: true } } });
    await expect(service.updateOrganizationSettings('org-a', 'hr-user', 'hr_manager', { payrollConfiguration: false })).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.organization.update).not.toHaveBeenCalled();
  });

  it('uses organization admin access without accepting another tenant from user input', async () => {
    prisma.organizationMembership.findFirst.mockResolvedValue({ role: { key: 'org_admin', permissions: [] }, organization: { id: 'org-a', name: 'Acme', settings: {} } });
    prisma.organization.update.mockResolvedValue({});
    prisma.auditLog.create.mockResolvedValue({});
    await service.updateOrganizationSettings('org-a', 'admin-a', 'org_admin', { companyName: 'Acme Changed' });
    expect(prisma.organization.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'org-a' } }));
    expect(prisma.organizationMembership.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ organizationId: 'org-a' }) }));
  });

  it('requires the explicit role-management permission for HR managers', async () => {
    prisma.organizationMembership.findFirst.mockResolvedValue({ role: { key: 'hr_manager', permissions: [] } });
    await expect(service.getOrganizationRoles('org-a', 'hr-user')).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.role.findMany).not.toHaveBeenCalled();
  });

  it('rejects platform permissions when assigning an organization role', async () => {
    prisma.organizationMembership.findFirst.mockResolvedValue({ role: { key: 'org_admin', permissions: [] } });
    prisma.role.findFirst.mockResolvedValue({ id: 'custom-role', isSystem: false });
    prisma.permission.findMany.mockResolvedValue([]);
    await expect(service.updateOrganizationRolePermissions('org-a', 'admin-a', 'custom-role', ['platform.tenants.manage'])).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.permission.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { key: { in: ['platform.tenants.manage'] }, NOT: { key: { startsWith: 'platform.' } } } }));
    expect(prisma.rolePermission.deleteMany).not.toHaveBeenCalled();
  });

  it('lists only active sessions belonging to the signed-in user and marks the current device', async () => {
    prisma.session.findMany.mockResolvedValue([{ id: 'session-1', ipAddress: null, userAgent: 'Browser', createdAt: new Date(), expiresAt: new Date() }]);
    await expect(service.listPersonalSessions('user-1', 'session-1')).resolves.toEqual([
      expect.objectContaining({ id: 'session-1', isCurrent: true }),
    ]);
    expect(prisma.session.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ userId: 'user-1', revokedAt: null }) }));
  });

  it('revokes only the requested user-owned session', async () => {
    prisma.session.updateMany.mockResolvedValue({ count: 1 });
    await expect(service.revokePersonalSession('user-1', 'session-1')).resolves.toEqual({ revoked: true });
    expect(prisma.session.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'session-1', userId: 'user-1', revokedAt: null } }));
  });

  it('revokes other active sessions while preserving the current session', async () => {
    prisma.session.updateMany.mockResolvedValue({ count: 2 });
    await expect(service.revokeOtherSessions('user-1', 'current-session')).resolves.toEqual({ revokedCount: 2 });
    expect(prisma.session.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: 'user-1', id: { not: 'current-session' }, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    }));
  });

  it('refuses to revoke other sessions without a verified current session id', async () => {
    await expect(service.revokeOtherSessions('user-1')).rejects.toThrow('Sign in again to identify the current device securely');
    expect(prisma.session.updateMany).not.toHaveBeenCalled();
  });

  it('persists personal profile fields and records a tenant-scoped audit event', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'user-1', isActive: true, firstName: 'Asha', lastName: 'Rao', phone: null, timeZone: 'UTC', locale: 'en', avatarUrl: null });
    prisma.user.update.mockResolvedValue({});
    prisma.auditLog.create.mockResolvedValue({});
    await service.updatePersonalSettings('user-1', { firstName: 'Asha New' }, 'org-1');
    expect(prisma.user.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'user-1' }, data: expect.objectContaining({ firstName: 'Asha New' }) }));
    expect(prisma.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ userId: 'user-1', organizationId: 'org-1', action: 'settings.personal.update', entityId: 'user-1' }) }));
  });
});
