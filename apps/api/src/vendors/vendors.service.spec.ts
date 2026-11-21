import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { VendorsService } from './vendors.service';
import { PrismaService } from '../prisma/prisma.service';

describe('VendorsService', () => {
  const actor = { sub: 'user-1', orgId: 'org-a', role: 'org_admin', permissions: [] } as const;
  type MockDb = {
    organizationMembership: { findFirst: jest.Mock };
    vendor: { create: jest.Mock; updateMany: jest.Mock; findFirst: jest.Mock; findMany: jest.Mock; count: jest.Mock; groupBy: jest.Mock };
    auditLog: { create: jest.Mock; findMany: jest.Mock };
    $transaction: jest.Mock;
  };
  let prisma: MockDb;
  let tx: MockDb;
  let service: VendorsService;

  beforeEach(() => {
    tx = { organizationMembership: { findFirst: jest.fn() }, vendor: { create: jest.fn(), updateMany: jest.fn(), findFirst: jest.fn(), findMany: jest.fn(), count: jest.fn(), groupBy: jest.fn() }, auditLog: { create: jest.fn(), findMany: jest.fn() }, $transaction: jest.fn() };
    prisma = {
      organizationMembership: { findFirst: jest.fn().mockResolvedValue({ role: { key: 'org_admin', permissions: [] } }) },
      vendor: { create: jest.fn(), updateMany: jest.fn(), findFirst: jest.fn(), findMany: jest.fn(), count: jest.fn(), groupBy: jest.fn() },
      auditLog: { findMany: jest.fn() },
      $transaction: jest.fn((input: unknown) => Array.isArray(input) ? Promise.all(input) : (input as (client: unknown) => unknown)(tx)),
    };
    service = new VendorsService(prisma as unknown as PrismaService);
  });

  it('creates a tenant-owned vendor and records an audit event transactionally', async () => {
    const vendor = { id: 'vendor-1', organizationId: 'org-a', vendorName: 'Acme', category: 'IT', status: 'PENDING' };
    tx.vendor.create.mockResolvedValue(vendor);
    await expect(service.create(actor, { vendorName: ' Acme ', category: ' IT ', contactPerson: 'Alex', email: 'ALEX@acme.test' })).resolves.toEqual(vendor);
    expect(tx.vendor.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ organizationId: 'org-a', email: 'alex@acme.test', createdById: 'user-1' }) }));
    expect(tx.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ organizationId: 'org-a', action: 'vendor.create' }) }));
  });

  it('rejects employees without an explicit vendor permission', async () => {
    prisma.organizationMembership.findFirst.mockResolvedValue({ role: { key: 'employee', permissions: [] } });
    await expect(service.list({ ...actor, role: 'employee' }, { page: 1, limit: 10 })).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.vendor.findMany).not.toHaveBeenCalled();
  });

  it('allows HR managers with persisted vendor permissions to use tenant-scoped vendor operations', async () => {
    prisma.organizationMembership.findFirst.mockResolvedValue({ role: { key: 'hr_manager', permissions: [{ permission: { key: 'vendors.view' } }, { permission: { key: 'vendors.manage' } }] } });
    prisma.vendor.findMany.mockResolvedValue([]);
    prisma.vendor.count.mockResolvedValue(0);

    await service.list({ ...actor, role: 'hr_manager' }, { page: 1, limit: 10 });

    expect(prisma.vendor.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ organizationId: 'org-a' }) }));
  });

  it('does not allow HR managers to perform vendor writes without vendors.manage', async () => {
    prisma.organizationMembership.findFirst.mockResolvedValue({ role: { key: 'hr_manager', permissions: [{ permission: { key: 'vendors.view' } }] } });

    await expect(service.create({ ...actor, role: 'hr_manager' }, { vendorName: 'Acme', category: 'IT', contactPerson: 'Alex' })).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.vendor.create).not.toHaveBeenCalled();
  });

  it('rejects a duplicate vendor name and category in the same organization', async () => {
    prisma.vendor.findFirst.mockResolvedValue({ id: 'existing-vendor' });
    await expect(service.create(actor, { vendorName: 'Acme', category: 'IT', contactPerson: 'Alex' })).rejects.toBeInstanceOf(ConflictException);
    expect(tx.vendor.create).not.toHaveBeenCalled();
  });

  it('scopes details to the actor organization and returns not found for another tenant ID', async () => {
    prisma.vendor.findFirst.mockResolvedValue(null);
    await expect(service.get(actor, 'vendor-from-org-b')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.vendor.findFirst).toHaveBeenCalledWith({ where: { id: 'vendor-from-org-b', organizationId: 'org-a', archivedAt: null } });
  });

  it('keeps tenant scope in list filters and uses validated pagination/sort keys', async () => {
    prisma.vendor.findMany.mockResolvedValue([]); prisma.vendor.count.mockResolvedValue(0);
    await service.list(actor, { page: 2, limit: 5, search: 'Acme', status: 'ACTIVE', sortBy: 'organizationId', sortOrder: 'asc' });
    expect(prisma.vendor.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ organizationId: 'org-a', status: 'ACTIVE', archivedAt: null }), skip: 5, take: 5, orderBy: { createdAt: 'asc' } }));
  });

  it('returns live summary counts', async () => {
    prisma.vendor.count.mockResolvedValue(8);
      prisma.vendor.groupBy.mockResolvedValueOnce([{ status: 'ACTIVE', _count: { _all: 5 } }, { status: 'PENDING', _count: { _all: 2 } }, { status: 'ON_HOLD', _count: { _all: 1 } }]).mockResolvedValueOnce([{ category: 'IT', _count: { _all: 8 } }]);
      await expect(service.stats(actor)).resolves.toEqual({ total: 8, active: 5, inactive: 0, pending: 2, onHold: 1, categories: [{ category: 'IT', count: 8 }] });
  });

  it('archives instead of deleting and records the transition', async () => {
    prisma.vendor.findFirst.mockResolvedValue({ id: 'v1', status: 'ACTIVE' });
    tx.vendor.updateMany.mockResolvedValue({ count: 1 });
    await expect(service.archive(actor, 'v1')).resolves.toEqual({ archived: true });
    expect(tx.vendor.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'v1', organizationId: 'org-a', archivedAt: null }, data: expect.objectContaining({ status: 'INACTIVE', updatedById: 'user-1' }) }));
    expect(tx.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ action: 'vendor.archive' }) }));
  });

  it('scopes vendor edits by organization inside the transaction', async () => {
    prisma.vendor.findFirst.mockResolvedValue({ id: 'vendor-1', vendorName: 'Old', category: 'IT', status: 'ACTIVE' });
    tx.vendor.updateMany.mockResolvedValue({ count: 1 });
    tx.vendor.findFirst.mockResolvedValue({ id: 'vendor-1', organizationId: 'org-a', vendorName: 'Updated', category: 'IT', status: 'ACTIVE' });
    await service.update(actor, 'vendor-1', { vendorName: 'Updated' });
    expect(tx.vendor.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'vendor-1', organizationId: 'org-a', archivedAt: null } }));
  });

  it('blocks edits to a vendor ID owned by another organization', async () => {
    prisma.vendor.findFirst.mockResolvedValue(null);
    await expect(service.update(actor, 'org-b-vendor', { vendorName: 'Attempt' })).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.vendor.findFirst).toHaveBeenCalledWith({ where: { id: 'org-b-vendor', organizationId: 'org-a', archivedAt: null } });
    expect(tx.vendor.updateMany).not.toHaveBeenCalled();
  });

  it('uses persisted permissions instead of stale token permissions', async () => {
    prisma.organizationMembership.findFirst.mockResolvedValue({ role: { key: 'hr_manager', permissions: [] } });
    await expect(service.list({ ...actor, role: 'org_admin', permissions: ['vendors.view'] }, { page: 1, limit: 10 })).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.vendor.findMany).not.toHaveBeenCalled();
  });

  it('escapes CSV values and protects against spreadsheet formulas', async () => {
    prisma.vendor.findMany.mockResolvedValue([{ vendorName: '=1+1', category: 'IT', contactPerson: 'Alex', email: 'a@b.test', phone: null, status: 'ACTIVE', rating: null, createdAt: new Date('2026-01-01T00:00:00Z') }]);
    const csv = await service.exportCsv(actor, {});
    expect(csv).toContain("'=1+1");
    expect(csv.split('\r\n')).toHaveLength(2);
  });
});
