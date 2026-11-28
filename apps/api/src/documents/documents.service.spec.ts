import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DocumentsService } from './documents.service';
import { DocumentStorage } from './document-storage';

describe('DocumentsService tenant authorization', () => {
  let prisma: { $queryRaw: jest.Mock; $executeRaw: jest.Mock };
  let service: DocumentsService;
  const user = { sub: 'user-a', email: 'a@example.test', orgId: 'org-a', role: 'hr_manager', permissions: ['documents.view'], iat: 0, exp: 0 };

  beforeEach(() => {
    prisma = { $queryRaw: jest.fn(), $executeRaw: jest.fn() };
    service = new DocumentsService(prisma as unknown as PrismaService, {} as DocumentStorage);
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
});
