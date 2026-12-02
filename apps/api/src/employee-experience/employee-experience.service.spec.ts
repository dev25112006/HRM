import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DocumentStorage } from '../documents/document-storage';
import { EmployeeExperienceService } from './employee-experience.service';

describe('EmployeeExperienceService authorization and tenant scope', () => {
  let prisma: { $queryRaw: jest.Mock; $executeRaw: jest.Mock; $transaction: jest.Mock };
  let service: EmployeeExperienceService;
  const employee = { sub: 'user-a', email: 'employee@example.test', orgId: 'org-a', role: 'employee', permissions: ['training.self', 'helpdesk.self', 'assets.self'], iat: 0, exp: 0 };

  beforeEach(() => {
    prisma = { $queryRaw: jest.fn().mockResolvedValue([]), $executeRaw: jest.fn().mockResolvedValue(0), $transaction: jest.fn((callback) => callback(prisma)) };
    service = new EmployeeExperienceService(prisma as unknown as PrismaService, {} as DocumentStorage);
  });

  it('denies employee access to HR asset inventory before querying data', async () => {
    await expect(service.manageAssets(employee)).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('scopes employee training to its active profile and authenticated organization', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([{ id: 'profile-a' }]).mockResolvedValueOnce([]);
    await expect(service.myTraining(employee)).resolves.toEqual([]);
    const profileQuery = prisma.$queryRaw.mock.calls[0][0] as Prisma.Sql;
    const trainingQuery = prisma.$queryRaw.mock.calls[1][0] as Prisma.Sql;
    expect(profileQuery.values).toEqual(expect.arrayContaining(['user-a', 'org-a']));
    expect(trainingQuery.values).toEqual(expect.arrayContaining(['org-a', 'profile-a']));
    expect(trainingQuery.sql).toContain('"organizationId"');
    expect(trainingQuery.sql).toContain('"employeeProfileId"');
  });

  it('returns not found when the authenticated employee has no active tenant profile', async () => {
    await expect(service.myTraining(employee)).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('restricts HR helpdesk queues to the manager organization', async () => {
    const manager = { ...employee, role: 'hr_manager', permissions: ['helpdesk.self', 'helpdesk.manage'] };
    await expect(service.manageTickets(manager)).resolves.toEqual([]);
    const query = prisma.$queryRaw.mock.calls[0][0] as Prisma.Sql;
    expect(query.values).toContain('org-a');
    expect(query.sql).toContain('t."organizationId"');
  });
});
