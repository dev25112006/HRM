import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DocumentsService } from './documents.service';
import { DocumentStorage } from './document-storage';

describe('DocumentsService tenant authorization', () => {
  let prisma: { $queryRaw: jest.Mock; $executeRaw: jest.Mock; tenantSubscription: { findUnique: jest.Mock } };
  let storage: { maxFileSizeBytes: jest.Mock; save: jest.Mock; read: jest.Mock; remove: jest.Mock };
  let service: DocumentsService;
  const user = { sub: 'user-a', email: 'a@example.test', orgId: 'org-a', role: 'hr_manager', permissions: ['documents.view'], iat: 0, exp: 0 };

  beforeEach(() => {
    prisma = { $queryRaw: jest.fn(), $executeRaw: jest.fn(), tenantSubscription: { findUnique: jest.fn().mockResolvedValue({ plan: { key: 'enterprise' } }) } };
    storage = { maxFileSizeBytes: jest.fn(() => 10_000), save: jest.fn(), read: jest.fn(), remove: jest.fn() };
    service = new DocumentsService(prisma as unknown as PrismaService, storage as unknown as DocumentStorage);
  });

  it('denies access when there is no active organization membership', async () => {
    prisma.$queryRaw.mockResolvedValue([]);

    await expect(service.getOwnProfile(user)).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('does not resolve an employee outside the authenticated tenant', async () => {
    prisma.$queryRaw
      .mockResolvedValueOnce([{ roleKey: 'hr_manager', permissions: ['documents.view'] }])
      .mockResolvedValueOnce([]);

    await expect(service.getEmployeeProfile(user, 'employee-from-another-org')).rejects.toBeInstanceOf(NotFoundException);
    const employeeLookup = prisma.$queryRaw.mock.calls[1][0] as { values: unknown[] };
    expect(employeeLookup.values).toContain('org-a');
    expect(employeeLookup.values).toContain('employee-from-another-org');
  });

  it('rejects unsupported Professional document categories before storing a file', async () => {
    const employee = { ...user, role: 'employee', permissions: ['documents.self'] };
    prisma.tenantSubscription.findUnique.mockResolvedValue({ plan: { key: 'professional', entitlements: { maxDocumentsPerEmployee: 2 } } });
    prisma.$queryRaw
      .mockResolvedValueOnce([{ roleKey: 'employee', permissions: ['documents.self'] }])
      .mockResolvedValueOnce([{ id: 'employee-a', employeeId: 'E-1', userId: 'user-a', organizationId: 'org-a', firstName: 'A', lastName: 'Employee', email: 'a@example.test', departmentId: null, departmentName: null, designationId: null, designationName: null, employmentType: 'FULL_TIME' }])
      .mockResolvedValueOnce([{ id: 'type-pan', key: 'pan', name: 'PAN', category: 'PERSONAL', description: null, isSensitive: true, employeeCanUpload: true, requiresExpiry: false, isActive: true, isRequired: false }]);

    await expect(service.upload(employee, undefined, {} as never, 'type-pan')).rejects.toBeInstanceOf(ForbiddenException);
    expect(storage.save).not.toHaveBeenCalled();
  });

  it('returns exactly the two Professional slots without Aadhaar identifiers', async () => {
    const employee = { ...user, role: 'employee', permissions: ['documents.self'] };
    prisma.tenantSubscription.findUnique.mockResolvedValue({ plan: { key: 'professional', entitlements: { maxDocumentsPerEmployee: 2 } } });
    prisma.$queryRaw
      .mockResolvedValueOnce([{ roleKey: 'employee', permissions: ['documents.self'] }])
      .mockResolvedValueOnce([{ id: 'employee-a', employeeId: 'E-1', userId: 'user-a', organizationId: 'org-a', firstName: 'A', lastName: 'Employee', email: 'a@example.test', departmentId: null, departmentName: null, designationId: null, designationName: null, employmentType: 'FULL_TIME' }])
      .mockResolvedValueOnce([
        { id: 'type-resume', key: 'resume', name: 'Resume / CV', category: 'PROFESSIONAL', description: null, isSensitive: false, employeeCanUpload: true, requiresExpiry: false, isActive: true, isRequired: false },
        { id: 'type-aadhaar', key: 'aadhaar', name: 'Aadhaar Card', category: 'PERSONAL', description: null, isSensitive: true, employeeCanUpload: true, requiresExpiry: false, isActive: true, isRequired: false },
        { id: 'type-pan', key: 'pan', name: 'PAN Card', category: 'PERSONAL', description: null, isSensitive: true, employeeCanUpload: true, requiresExpiry: false, isActive: true, isRequired: false },
      ])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ documentCount: 0n, storageBytes: 0n }])
      .mockResolvedValueOnce([{ storageBytes: 0n }])
      .mockResolvedValueOnce([{ documentCount: 0n, storageBytes: 0n }]);

    const result = await service.getOwnProfile(employee);
    expect(result.documents.map((document) => document.key)).toEqual(['resume', 'aadhaar']);
    expect(result.documents.find((document) => document.key === 'aadhaar')?.isSensitive).toBe(true);
    expect(JSON.stringify(result)).not.toMatch(/\b\d{12}\b/);
    expect(JSON.stringify(result)).not.toContain('aadhaarNumber');
  });

  it('loads a paginated employee document list with batched tenant-scoped profile queries', async () => {
    prisma.$queryRaw
      .mockResolvedValueOnce([{ roleKey: 'hr_manager', permissions: ['documents.view'] }])
      .mockResolvedValueOnce([{ total: 1n }])
      .mockResolvedValueOnce([{
        id: 'employee-a', employeeId: 'E-1', userId: 'user-a', organizationId: 'org-a', firstName: 'A', lastName: 'Employee', email: 'a@example.test',
        departmentId: null, departmentName: null, designationId: null, designationName: null, employmentType: 'FULL_TIME',
      }])
      .mockResolvedValueOnce([
        { employeeProfileId: 'employee-a', id: 'type-public', key: 'resume', name: 'Resume', category: 'PROFESSIONAL', description: null, isSensitive: false, employeeCanUpload: true, requiresExpiry: false, isActive: true, isRequired: false },
        { employeeProfileId: 'employee-a', id: 'type-private', key: 'pan', name: 'PAN', category: 'PERSONAL', description: null, isSensitive: true, employeeCanUpload: true, requiresExpiry: false, isActive: true, isRequired: true },
      ])
      .mockResolvedValueOnce([]);

    const result = await service.listEmployees(user, { page: 1, limit: 20 });

    expect(result.items).toHaveLength(1);
    expect(result.items[0].documents.map((document) => document.documentTypeId)).toEqual(['type-public']);
    expect(result.items[0].completion.totalRequired).toBe(1);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(5);
    const [typesQuery, versionsQuery] = prisma.$queryRaw.mock.calls.slice(3).map(([query]) => query as { values: unknown[] });
    expect(typesQuery.values).toContain('org-a');
    expect(typesQuery.values).toContain('employee-a');
    expect(versionsQuery.values).toContain('org-a');
    expect(versionsQuery.values).toContain('employee-a');
  });
});
