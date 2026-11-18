import { ConflictException } from '@nestjs/common';
import { ProvisioningService } from './provisioning.service';

const dto = {
  orderId: 'order_2026_001',
  organizationName: 'Acme',
  ownerEmail: 'owner@example.com',
  ownerName: 'Acme Owner',
  planKey: 'starter',
};

describe('ProvisioningService idempotency', () => {
  const request = {
    id: 'request-1',
    idempotencyKey: 'order_2026_001_hrm',
    orderId: dto.orderId,
    requestHash: '',
    status: 'AWAITING_ACCOUNT_PROVISIONING',
    organization: { id: 'org-1', name: 'Acme', slug: 'acme' },
  };
  const prisma: any = {
    commerceOrder: { findUnique: jest.fn() },
    provisioningRequest: { findUnique: jest.fn() },
  };
  const service = new ProvisioningService(prisma);

  beforeEach(() => {
    prisma.commerceOrder.findUnique.mockReset().mockResolvedValue({
      status: 'COMPLETED', organizationName: dto.organizationName,
      ownerEmail: dto.ownerEmail, plan: { key: dto.planKey },
    });
    prisma.provisioningRequest.findUnique.mockReset();
  });

  it('returns the completed organization without creating a second tenant', async () => {
    const { createHash } = await import('node:crypto');
    const requestHash = createHash('sha256').update(JSON.stringify(dto)).digest('hex');
    prisma.provisioningRequest.findUnique.mockResolvedValue({ ...request, requestHash });
    const result = await service.provision(dto, 'order_2026_001_hrm');
    expect(result.organization).toEqual(request.organization);
    expect(result.status).toBe('AWAITING_ACCOUNT_PROVISIONING');
    expect(prisma.commerceOrder.findUnique).toHaveBeenCalledTimes(1);
    expect(prisma.provisioningRequest.findUnique).toHaveBeenCalledTimes(1);
  });

  it('rejects reuse of an idempotency key for changed input', async () => {
    prisma.provisioningRequest.findUnique.mockResolvedValue({ ...request, requestHash: 'different' });
    await expect(service.provision(dto, 'order_2026_001_hrm')).rejects.toThrow(ConflictException);
  });

  it('creates a paid organization and subscription without creating users or invitations', async () => {
    const createdOrganization = { id: 'org-2', name: 'Acme', slug: 'acme', status: 'PENDING_PROVISIONING' };
    const tx: any = {
      commerceOrder: { findUnique: jest.fn().mockResolvedValue({ status: 'PAID' }) },
      provisioningRequest: { create: jest.fn().mockResolvedValue({ id: 'request-2' }), update: jest.fn() },
      organization: { findUnique: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue(createdOrganization) },
      role: { create: jest.fn().mockResolvedValue({ id: 'role-2' }) },
      permission: { findMany: jest.fn().mockResolvedValue([]) },
      rolePermission: { createMany: jest.fn() },
      tenantSubscription: { create: jest.fn() },
      auditLog: { create: jest.fn() },
      user: { create: jest.fn() },
      organizationMembership: { create: jest.fn() },
      organizationInvitation: { create: jest.fn() },
    };
    prisma.commerceOrder.findUnique.mockResolvedValue({ status: 'PAID', organizationName: dto.organizationName, ownerEmail: dto.ownerEmail, plan: { key: dto.planKey } });
    prisma.provisioningRequest.findUnique.mockResolvedValue(null);
    prisma.subscriptionPlan = { findUnique: jest.fn().mockResolvedValue({ id: 'plan-1', key: 'starter', isActive: true, entitlements: {} }) };
    prisma.$transaction = jest.fn((callback: (value: unknown) => unknown) => callback(tx));
    const result = await service.provision(dto, 'paid-order-order_2026_001');
    expect(result.status).toBe('AWAITING_ACCOUNT_PROVISIONING');
    expect(tx.organization.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: 'PENDING_PROVISIONING', email: dto.ownerEmail }) }));
    expect(tx.tenantSubscription.create).toHaveBeenCalled();
    expect(tx.user.create).not.toHaveBeenCalled();
    expect(tx.organizationMembership.create).not.toHaveBeenCalled();
    expect(tx.organizationInvitation.create).not.toHaveBeenCalled();
  });
});
