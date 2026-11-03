import { Test, TestingModule } from '@nestjs/testing';
import { PlatformService } from './platform.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PlatformService', () => {
  let service: PlatformService;
  let prisma: any;

  const platformUser: any = { sub: 'platform-user', orgId: null, permissions: [] };

  beforeEach(async () => {
    prisma = {
      $transaction: jest.fn(async (arg: any) => (typeof arg === 'function' ? arg(prisma) : Promise.all(arg))),
      user: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      organization: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        create: jest.fn(),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
      organizationInvitation: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        findMany: jest.fn(),
      },
      publicDemoRequest: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
      },
      subscriptionPlan: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      tenantSubscription: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
        update: jest.fn(),
      },
      role: {
        findFirst: jest.fn(),
        create: jest.fn(),
        upsert: jest.fn(),
        findUnique: jest.fn(),
      },
      platformInvitation: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
      },
      permission: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      rolePermission: {
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      organizationMembership: {
        upsert: jest.fn().mockResolvedValue({}),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [PlatformService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<PlatformService>(PlatformService);
  });

  it('rejects users without a platform role', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'platform-user', isActive: true, platformRole: null });
    await expect(service.listOrganizations(platformUser)).rejects.toThrow('Insufficient permissions');
  });

  it('rejects inactive platform users', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'platform-user', isActive: false, platformRole: { scope: 'PLATFORM', permissions: [] } });
    await expect(service.listOrganizations(platformUser)).rejects.toThrow('Insufficient permissions');
  });

  it('rejects platform users missing the required permission', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'platform-user', isActive: true, platformRole: { scope: 'PLATFORM', permissions: [] } });
    await expect(service.listOrganizations(platformUser)).rejects.toThrow('Insufficient permissions');
  });

  it('lists organizations for authorized platform users', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'platform-user', isActive: true, platformRole: { scope: 'PLATFORM', permissions: [{ permission: { key: 'platform.tenants.view' } }] } });
    prisma.organization.findMany.mockResolvedValue([{ id: 'org-1' }]);
    const result = await service.listOrganizations(platformUser);
    expect(result).toHaveLength(1);
  });

  it('updates organization status and records an audit log', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'platform-user', isActive: true, platformRole: { scope: 'PLATFORM', permissions: [{ permission: { key: 'platform.tenants.manage' } }] } });
    prisma.organization.findUnique.mockResolvedValue({ id: 'org-1', status: 'ACTIVE' });
    prisma.organization.update.mockResolvedValue({ id: 'org-1', status: 'SUSPENDED' });
    const result = await service.updateOrganizationStatus(platformUser, 'org-1', 'SUSPENDED' as any);
    expect(result.status).toBe('SUSPENDED');
    expect(prisma.auditLog.create).toHaveBeenCalled();
  });
  it('provisions an organization and returns an invitation token', async () => {
    const platformUser = { sub: 'platform-user', permissions: [] };
    prisma.user.findUnique.mockResolvedValue({ id: 'platform-user', isActive: true, platformRole: { scope: 'PLATFORM', permissions: [{ permission: { key: 'platform.tenants.manage' } }] } });
    prisma.organization.findUnique.mockResolvedValue(null);
    prisma.organization.create.mockResolvedValue({ id: 'org-1', name: 'Acme', slug: 'acme' });
    prisma.role.findFirst.mockResolvedValue(null);
    prisma.role.create.mockResolvedValue({ id: 'role-1', key: 'org_admin' });
    prisma.organizationInvitation.create.mockResolvedValue({ id: 'inv-1' });
    const result = await service.provisionOrganization(platformUser, { name: 'Acme', adminEmail: 'admin@acme.com' });
    expect(result.organization.id).toBe('org-1');
    expect(result.invitationToken).toBeTruthy();
  });

  it('rejects duplicate pending invitations', async () => {
    const platformUser = { sub: 'platform-user', permissions: [] };
    prisma.user.findUnique.mockResolvedValue({ id: 'platform-user', isActive: true, platformRole: { scope: 'PLATFORM', permissions: [{ permission: { key: 'platform.tenants.manage' } }] } });
    prisma.organization.findUnique.mockResolvedValue({ id: 'org-1', status: 'ACTIVE' });
    prisma.role.findFirst.mockResolvedValue({ id: 'role-1' });
    prisma.organizationInvitation.findFirst.mockResolvedValue({ id: 'inv-1' });
    await expect(service.createInvitation(platformUser, { organizationId: 'org-1', email: 'admin@acme.com' })).rejects.toThrow('pending invitation already exists');
  });

  it('accepts an invitation and creates membership', async () => {
    prisma.organizationInvitation.findUnique.mockResolvedValue({ id: 'inv-1', email: 'admin@acme.com', status: 'PENDING', expiresAt: new Date(Date.now() + 10000), organizationId: 'org-1', roleId: 'role-1', organization: { id: 'org-1', status: 'ACTIVE' }, role: { id: 'role-1' } });
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({ id: 'user-1', email: 'admin@acme.com' });
    prisma.organizationInvitation.update.mockResolvedValue({ id: 'inv-1', status: 'REDEEMED' });
    const result = await service.acceptInvitation({ token: 'token', password: 'password123' });
    expect(result.user.id).toBe('user-1');
    expect(prisma.organizationMembership.upsert).toHaveBeenCalled();
  });

  it('rejects expired invitations', async () => {
    prisma.organizationInvitation.findUnique.mockResolvedValue({ id: 'inv-1', email: 'admin@acme.com', status: 'PENDING', expiresAt: new Date(Date.now() - 10000), organizationId: 'org-1', organization: { id: 'org-1', status: 'ACTIVE' } });
    prisma.organizationInvitation.update.mockResolvedValue({ id: 'inv-1', status: 'EXPIRED' });
    await expect(service.acceptInvitation({ token: 'token', password: 'password123' })).rejects.toThrow('expired');
  });

  it('creates and lists public demo requests', async () => {
    prisma.publicDemoRequest.create.mockResolvedValue({ id: 'demo-1', name: 'Jane', email: 'jane@example.com', company: 'Acme' });
    const result = await service.createDemoRequest({ name: 'Jane', email: 'jane@example.com', company: 'Acme' }, '127.0.0.1');
    expect(result.id).toBe('demo-1');
  });

  it('assigns a subscription plan to an organization', async () => {
    const platformUser = { sub: 'platform-user', permissions: [] };
    prisma.user.findUnique.mockResolvedValue({ id: 'platform-user', isActive: true, platformRole: { scope: 'PLATFORM', permissions: [{ permission: { key: 'platform.tenants.manage' } }] } });
    prisma.organization.findUnique.mockResolvedValue({ id: 'org-1' });
    prisma.subscriptionPlan.findUnique.mockResolvedValue({ id: 'plan-1', key: 'starter' });
    prisma.tenantSubscription.upsert.mockResolvedValue({ id: 'sub-1', organizationId: 'org-1', planId: 'plan-1', status: 'TRIAL' });
    const result = await service.assignSubscription(platformUser, 'org-1', { planKey: 'starter' });
    expect(result.id).toBe('sub-1');
  });

  it('creates a platform invitation and returns a token in non-production', async () => {
    const platformUser = { sub: 'platform-user', permissions: [] };
    prisma.user.findUnique.mockResolvedValue({ id: 'platform-user', isActive: true, platformRole: { scope: 'PLATFORM', permissions: [{ permission: { key: 'platform.users.manage' } }] } });
    prisma.role.findUnique.mockResolvedValue({ id: 'role-1', scope: 'PLATFORM', organizationId: null });
    prisma.platformInvitation.findFirst.mockResolvedValue(null);
    prisma.platformInvitation.create.mockResolvedValue({ id: 'inv-1', email: 'new@example.com', platformRoleId: 'role-1', status: 'PENDING' });
    const result = await service.createPlatformInvitation(platformUser, { email: 'new@example.com', platformRoleId: 'role-1' });
    expect(result.invitationToken).toBeTruthy();
  });

  it('rejects duplicate pending platform invitations', async () => {
    const platformUser = { sub: 'platform-user', permissions: [] };
    prisma.user.findUnique.mockResolvedValue({ id: 'platform-user', isActive: true, platformRole: { scope: 'PLATFORM', permissions: [{ permission: { key: 'platform.users.manage' } }] } });
    prisma.role.findUnique.mockResolvedValue({ id: 'role-1', scope: 'PLATFORM', organizationId: null });
    prisma.platformInvitation.findFirst.mockResolvedValue({ id: 'inv-1' });
    await expect(service.createPlatformInvitation(platformUser, { email: 'new@example.com', platformRoleId: 'role-1' })).rejects.toThrow('pending platform invitation already exists');
  });

  it('validates a platform invitation without exposing token hash', async () => {
    prisma.platformInvitation.findUnique.mockResolvedValue({ id: 'inv-1', email: 'new@example.com', status: 'PENDING', expiresAt: new Date(Date.now() + 1000), revokedAt: null, platformRole: { id: 'role-1', key: 'platform_admin', name: 'Platform Admin', scope: 'PLATFORM' } });
    const result = await service.validatePlatformInvitation('token');
    expect(result.email).toBe('new@example.com');
    expect((result as any).tokenHash).toBeUndefined();
  });

  it('rejects expired platform invitations', async () => {
    prisma.platformInvitation.findUnique.mockResolvedValue({ id: 'inv-1', email: 'new@example.com', status: 'PENDING', expiresAt: new Date(Date.now() - 1000), revokedAt: null, platformRole: { id: 'role-1', key: 'platform_admin', name: 'Platform Admin', scope: 'PLATFORM' } });
    prisma.platformInvitation.update.mockResolvedValue({ id: 'inv-1', status: 'EXPIRED' });
    await expect(service.validatePlatformInvitation('token')).rejects.toThrow('expired');
  });

  it('accepts a platform invitation and creates a user', async () => {
    prisma.platformInvitation.findUnique.mockResolvedValue({ id: 'inv-1', email: 'new@example.com', status: 'PENDING', expiresAt: new Date(Date.now() + 1000), revokedAt: null, platformRoleId: 'role-1', platformRole: { id: 'role-1', scope: 'PLATFORM' } });
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({ id: 'user-1', email: 'new@example.com' });
    prisma.platformInvitation.updateMany.mockResolvedValue({ count: 1 });
    const result = await service.acceptPlatformInvitation({ token: 'token', password: 'password123', confirmPassword: 'password123' });
    expect(result.email).toBe('new@example.com');
  });

});
