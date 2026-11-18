import { Test, TestingModule } from '@nestjs/testing';
import { PlatformService } from './platform.service';
import { PrismaService } from '../prisma/prisma.service';
import { PlanEntitlementService } from './plan-entitlement.service';
import { CommerceService } from '../commerce/commerce.service';

describe('PlatformService', () => {
  let service: PlatformService;
  let prisma: any;

  const platformUser: any = { sub: 'platform-user', orgId: null, permissions: [] };

  beforeEach(async () => {
    prisma = {
      $queryRaw: jest.fn(),
      $transaction: jest.fn(async (arg: any) => (typeof arg === 'function' ? arg(prisma) : Promise.all(arg))),
      user: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      organization: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        create: jest.fn(),
        updateMany: jest.fn(),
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
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      tenantSubscription: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
        update: jest.fn(),
      },
      planPrice: { findFirst: jest.fn() },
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
        create: jest.fn().mockResolvedValue({}),
      },
      provisioningRequest: { findUnique: jest.fn(), findMany: jest.fn(), update: jest.fn() },
      session: { updateMany: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformService,
        { provide: PrismaService, useValue: prisma },
        { provide: CommerceService, useValue: { sendProvisioningWelcomeEmail: jest.fn().mockResolvedValue({ status: 'SENT', sent: true }) } },
        { provide: PlanEntitlementService, useValue: { getPlanEntitlement: jest.fn().mockResolvedValue({ isActive: true, employeeLimit: null }) } },
      ],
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

  it('requires the explicit documents overview permission and returns aggregate-only metrics', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'platform-user', isActive: true, platformRole: { scope: 'PLATFORM', permissions: [{ permission: { key: 'platform.documents.view' } }] } });
    prisma.$queryRaw.mockResolvedValue([{ organizations: 3n, documents: 14n, pending: 2n, approved: 10n, rejected: 2n }]);

    await expect(service.getDocumentPlatformOverview(platformUser)).resolves.toEqual({ scope: 'platform_aggregate', organizationsWithDocuments: 3, currentDocuments: 14, pendingReview: 2, approved: 10, rejectedOrResubmission: 2, employeeRecordsExposed: false });
  });

  it('does not disclose the document aggregate without platform.documents.view', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'platform-user', isActive: true, platformRole: { scope: 'PLATFORM', permissions: [{ permission: { key: 'platform.tenants.view' } }] } });

    await expect(service.getDocumentPlatformOverview(platformUser)).rejects.toThrow('Insufficient permissions');
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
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
  it('rejects primary-admin invitation links', async () => {
    const platformUser = { sub: 'platform-user', permissions: [] };
    prisma.user.findUnique.mockResolvedValue({ id: 'platform-user', isActive: true, platformRole: { scope: 'PLATFORM', permissions: [{ permission: { key: 'platform.tenants.manage' } }] } });
    prisma.organization.findUnique.mockResolvedValue({ id: 'org-1', status: 'ACTIVE' });
    prisma.role.findFirst.mockResolvedValue({ id: 'role-1', key: 'org_admin' });
    await expect(service.createInvitation(platformUser, { organizationId: 'org-1', email: 'admin@acme.com' })).rejects.toThrow('PRIMARY_ADMIN_REQUIRES_MANUAL_PROVISIONING');
    expect(prisma.organizationInvitation.create).not.toHaveBeenCalled();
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

  it('creates the primary admin only for verified paid orders without returning credentials', async () => {
    const platformUser = { sub: 'platform-user', permissions: [] };
    const organization = { id: 'org-1', name: 'Acme', status: 'PENDING_PROVISIONING' };
    const order = { id: 'order-1', status: 'COMPLETED', payments: [{ status: 'SUCCEEDED', verifiedAt: new Date() }] };
    const pending = { id: 'request-1', orderId: 'order-1', status: 'AWAITING_ACCOUNT_PROVISIONING', primaryAdminUserId: null, organization, order, primaryAdmin: null };
    prisma.user.findUnique.mockResolvedValueOnce({ id: 'platform-user', isActive: true, platformRole: { scope: 'PLATFORM', permissions: [{ permission: { key: 'platform.tenants.manage' } }] } });
    prisma.user.findFirst.mockResolvedValue(null);
    prisma.provisioningRequest.findUnique.mockResolvedValue(pending);
    prisma.organization.findFirst.mockResolvedValue(null);
    prisma.subscriptionPlan.findUnique.mockResolvedValue({ id: 'plan-1', entitlements: {} });
    prisma.role.findFirst.mockResolvedValue({ id: 'role-1', key: 'org_admin' });
    prisma.user.create.mockResolvedValue({ id: 'admin-1', email: 'admin@acme.com', firstName: 'Jane', lastName: 'Owner' });
    prisma.organization.update.mockResolvedValue({});
    prisma.tenantSubscription.update.mockResolvedValue({});
    prisma.provisioningRequest.update.mockResolvedValue({});
    prisma.$transaction.mockImplementation(async (callback: any) => callback(prisma));
    const result = await service.createProvisionedAdmin(platformUser, 'order-1', { organizationName: 'Acme', organizationEmail: 'office@acme.com', adminFullName: 'Jane Owner', adminEmail: 'admin@acme.com', temporaryPassword: 'only-for-email-123', planId: 'plan-1', organizationStatus: 'ACTIVE' });
    expect(result.admin).toEqual({ id: 'admin-1', email: 'admin@acme.com', firstName: 'Jane', lastName: 'Owner' });
    expect(JSON.stringify(result)).not.toContain('only-for-email-123');
    expect(prisma.user.create.mock.calls[0][0].data).toMatchObject({ mustChangePassword: true, email: 'admin@acme.com' });
    expect(prisma.organizationMembership.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ userId: 'admin-1', organizationId: 'org-1', roleId: 'role-1' }) }));
    expect(prisma.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ action: 'tenant.credential.issued', newValues: expect.not.objectContaining({ password: expect.anything() }) }) }));
  });

  it('rejects an already registered primary-admin email before creating an account', async () => {
    const platformUser = { sub: 'platform-user', permissions: [] };
    prisma.user.findUnique.mockResolvedValueOnce({ id: 'platform-user', isActive: true, platformRole: { scope: 'PLATFORM', permissions: [{ permission: { key: 'platform.tenants.manage' } }] } });
    prisma.user.findFirst.mockResolvedValueOnce({ id: 'existing-user' });
    await expect(service.createProvisionedAdmin(platformUser, 'order-1', { organizationName: 'Acme', organizationEmail: 'office@acme.com', adminFullName: 'Jane Owner', adminEmail: 'admin@acme.com', planId: 'plan-1', organizationStatus: 'ACTIVE' })).rejects.toThrow('ADMIN_EMAIL_ALREADY_IN_USE');
    expect(prisma.user.findFirst).toHaveBeenCalledWith({ where: { email: { equals: 'admin@acme.com', mode: 'insensitive' } }, select: { id: true } });
    expect(prisma.provisioningRequest.findUnique).not.toHaveBeenCalled();
  });

  it('rejects an organization contact email already owned by another tenant', async () => {
    const platformUser = { sub: 'platform-user', permissions: [] };
    const organization = { id: 'org-1', name: 'Acme', status: 'PENDING_PROVISIONING' };
    const pending = { id: 'request-1', orderId: 'order-1', status: 'AWAITING_ACCOUNT_PROVISIONING', primaryAdminUserId: null, primaryAdmin: null, organization, order: { id: 'order-1', status: 'COMPLETED', payments: [{ status: 'SUCCEEDED', verifiedAt: new Date() }] } };
    prisma.user.findUnique.mockResolvedValueOnce({ id: 'platform-user', isActive: true, platformRole: { scope: 'PLATFORM', permissions: [{ permission: { key: 'platform.tenants.manage' } }] } });
    prisma.user.findFirst.mockResolvedValue(null);
    prisma.provisioningRequest.findUnique.mockResolvedValue(pending);
    prisma.organization.findFirst.mockResolvedValue({ id: 'another-org' });

    await expect(service.createProvisionedAdmin(platformUser, 'order-1', { organizationName: 'Acme', organizationEmail: 'Office@Acme.com', adminFullName: 'Jane Owner', adminEmail: 'admin@acme.com', planId: 'plan-1', organizationStatus: 'ACTIVE' })).rejects.toThrow('ORGANIZATION_EMAIL_ALREADY_IN_USE');
    expect(prisma.organization.findFirst).toHaveBeenCalledWith({ where: { email: { equals: 'office@acme.com', mode: 'insensitive' }, id: { not: 'org-1' }, deletedAt: null }, select: { id: true } });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('denies organization employee and HR roles from provisioning customer organizations', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'member-user', isActive: true, platformRole: null });
    for (const role of ['employee', 'hr_manager']) {
      await expect(service.createProvisionedAdmin({ sub: 'member-user', role, permissions: ['platform.tenants.manage'] } as any, 'order-1', { organizationName: 'Acme', organizationEmail: 'office@acme.com', adminFullName: 'Jane Owner', adminEmail: 'admin@acme.com', planId: 'plan-1', organizationStatus: 'ACTIVE' })).rejects.toThrow('Insufficient permissions');
    }
    expect(prisma.provisioningRequest.findUnique).not.toHaveBeenCalled();
  });

  it('does not send welcome credentials when transactional account creation fails', async () => {
    const platformUser = { sub: 'platform-user', permissions: [] };
    const pending = { id: 'request-1', orderId: 'order-1', status: 'AWAITING_ACCOUNT_PROVISIONING', primaryAdminUserId: null, primaryAdmin: null, organization: { id: 'org-1', name: 'Acme', status: 'PENDING_PROVISIONING' }, order: { id: 'order-1', status: 'COMPLETED', payments: [{ status: 'SUCCEEDED', verifiedAt: new Date() }] } };
    prisma.user.findUnique.mockResolvedValue({ id: 'platform-user', isActive: true, platformRole: { scope: 'PLATFORM', permissions: [{ permission: { key: 'platform.tenants.manage' } }] } });
    prisma.user.findFirst.mockResolvedValue(null);
    prisma.provisioningRequest.findUnique.mockResolvedValue(pending);
    prisma.organization.findFirst.mockResolvedValue(null);
    prisma.subscriptionPlan.findUnique.mockResolvedValue({ id: 'plan-1', entitlements: {} });
    prisma.role.findFirst.mockResolvedValue({ id: 'role-1', key: 'org_admin' });
    prisma.user.create.mockRejectedValue(new Error('USER_CREATE_FAILED'));
    prisma.$transaction.mockImplementation(async (callback: any) => callback(prisma));
    const sendWelcome = jest.spyOn((service as any).commerce, 'sendProvisioningWelcomeEmail');

    await expect(service.createProvisionedAdmin(platformUser, 'order-1', { organizationName: 'Acme', organizationEmail: 'office@acme.com', adminFullName: 'Jane Owner', adminEmail: 'admin@acme.com', planId: 'plan-1', organizationStatus: 'ACTIVE' })).rejects.toThrow('USER_CREATE_FAILED');
    expect(sendWelcome).not.toHaveBeenCalled();
  });

  it('reissues credentials after email failure without creating a second admin', async () => {
    const platformUser = { sub: 'platform-user', permissions: [] };
    const provisioning = { id: 'request-1', orderId: 'order-1', status: 'COMPLETED', organization: { id: 'org-1', name: 'Acme' }, order: { id: 'order-1', status: 'COMPLETED', payments: [{ status: 'SUCCEEDED', verifiedAt: new Date() }] }, primaryAdmin: { id: 'admin-1', email: 'admin@acme.com', firstName: 'Jane', lastName: 'Owner' } };
    prisma.user.findUnique.mockResolvedValue({ id: 'platform-user', isActive: true, platformRole: { scope: 'PLATFORM', permissions: [{ permission: { key: 'platform.tenants.manage' } }] } });
    prisma.provisioningRequest.findUnique.mockResolvedValue(provisioning);
    prisma.$transaction.mockImplementation(async (callback: any) => callback(prisma));
    const sendWelcome = jest.spyOn((service as any).commerce, 'sendProvisioningWelcomeEmail').mockResolvedValue({ status: 'FAILED', sent: false });

    const result = await service.resendProvisionedAdminCredentials(platformUser, 'order-1', {});

    expect(result.emailDelivery.status).toBe('FAILED');
    expect(prisma.user.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'admin-1' }, data: expect.objectContaining({ mustChangePassword: true }) }));
    expect(prisma.user.create).not.toHaveBeenCalled();
    expect(sendWelcome).toHaveBeenCalledWith(expect.objectContaining({ orderId: 'order-1', adminUserId: 'admin-1' }));
    expect(JSON.stringify(sendWelcome.mock.calls)).not.toContain(prisma.user.update.mock.calls[0][0].data.passwordHash);
  });

  it('creates and lists public demo requests', async () => {
    prisma.publicDemoRequest.create.mockResolvedValue({ id: 'demo-1', name: 'Jane', email: 'jane@example.com', company: 'Acme' });
    const result = await service.createDemoRequest({ name: 'Jane', email: 'jane@example.com', company: 'Acme' }, '127.0.0.1');
    expect(result.id).toBe('demo-1');
  });

  it('assigns a subscription plan to an organization', async () => {
    const platformUser = { sub: 'platform-user', permissions: [] };
    prisma.user.findUnique.mockResolvedValue({ id: 'platform-user', isActive: true, platformRole: { scope: 'PLATFORM', permissions: [{ permission: { key: 'platform.tenants.manage' } }] } });
    prisma.organization.findFirst.mockResolvedValue({ id: 'org-1' });
    prisma.subscriptionPlan.findFirst.mockResolvedValue({ id: 'plan-1', key: 'starter', entitlements: { maxEmployees: 25 } });
    prisma.tenantSubscription.upsert.mockResolvedValue({ id: 'sub-1', organizationId: 'org-1', planId: 'plan-1', status: 'TRIAL' });
    const result = await service.assignSubscription(platformUser, 'org-1', { planKey: 'starter' });
    expect(result.id).toBe('sub-1');
    expect(prisma.tenantSubscription.upsert).toHaveBeenCalledWith(expect.objectContaining({
      update: expect.objectContaining({ planId: 'plan-1', status: 'TRIAL', entitlements: { maxEmployees: 25 } }),
      create: expect.objectContaining({ organizationId: 'org-1', planId: 'plan-1', status: 'TRIAL', entitlements: { maxEmployees: 25 } }),
    }));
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
