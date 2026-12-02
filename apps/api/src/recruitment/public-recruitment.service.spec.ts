import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PublicRecruitmentService } from './public-recruitment.service';
import { PublicJobApplicationDto } from './public-recruitment.dto';

const dto = (overrides: Partial<PublicJobApplicationDto> = {}): PublicJobApplicationDto => ({
  firstName: 'Alex', lastName: 'Candidate', email: ' Alex@Example.test ', phone: '+1 555 123 4567', currentLocation: 'Austin', experienceYears: 4, consent: true, ...overrides,
});

describe('PublicRecruitmentService', () => {
  it('combines text filters with expiry and tenant visibility constraints', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const count = jest.fn().mockResolvedValue(0);
    const prisma = { jobOpening: { findMany, count }, $transaction: jest.fn().mockResolvedValue([[], 0]) } as unknown as PrismaService;
    const service = new PublicRecruitmentService(prisma, {} as never);
    await service.list({ search: 'engineer', department: 'Research', location: 'Remote', employmentType: 'FULL_TIME', page: 1, pageSize: 12 }, '127.0.0.1');
    const where = findMany.mock.calls[0]?.[0]?.where;
    expect(where).toEqual(expect.objectContaining({ status: 'ACTIVE', publicVisible: true, publicationStatus: 'PUBLISHED', organization: { status: 'ACTIVE', deletedAt: null }, department: { name: { contains: 'Research', mode: 'insensitive' } }, location: { contains: 'Remote', mode: 'insensitive' }, employmentType: 'FULL_TIME' }));
    expect(where.AND).toHaveLength(2);
  });

  it('does not write anything for a filled honeypot', async () => {
    const prisma = { jobOpening: { findFirst: jest.fn() } } as unknown as PrismaService;
    const service = new PublicRecruitmentService(prisma, {} as never);
    await expect(service.apply('org', 'role', dto({ website: 'bot' }), undefined, '127.0.0.1')).resolves.toEqual({ accepted: true });
    expect(prisma.jobOpening.findFirst).not.toHaveBeenCalled();
  });

  it('requires consent before resolving or writing the application', async () => {
    const prisma = { jobOpening: { findFirst: jest.fn() } } as unknown as PrismaService;
    const service = new PublicRecruitmentService(prisma, {} as never);
    await expect(service.apply('org', 'role', dto({ consent: false }), undefined, '127.0.0.1')).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.jobOpening.findFirst).not.toHaveBeenCalled();
  });

  it('creates tenant-scoped application history without overwriting an existing candidate profile', async () => {
    const job = { id: 'job-id', organizationId: 'tenant-a', slug: 'role', title: 'Role', organization: { slug: 'org', name: 'Tenant A' } };
    const candidate = { id: 'candidate-id', organizationId: 'tenant-a', email: 'alex@example.test', firstName: 'Existing', lastName: 'Profile' };
    const tx = {
      candidate: { findFirst: jest.fn().mockResolvedValue(candidate), update: jest.fn(), create: jest.fn() },
      jobApplication: { create: jest.fn().mockResolvedValue({ referenceNumber: 'PP-2026-ABC', appliedAt: new Date() }) },
      publicJobEvent: { create: jest.fn() },
      auditLog: { create: jest.fn() },
    };
    const prisma = {
      jobOpening: { findFirst: jest.fn().mockResolvedValue(job) },
      $transaction: jest.fn((callback: (tx: typeof tx) => unknown) => callback(tx)),
    } as unknown as PrismaService;
    const service = new PublicRecruitmentService(prisma, {} as never);
    const result = await service.apply('org', 'role', dto(), undefined, '127.0.0.1');
    expect(result).toEqual(expect.objectContaining({ accepted: true, referenceNumber: 'PP-2026-ABC' }));
    expect(tx.candidate.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { organizationId: 'tenant-a', email: 'alex@example.test', deletedAt: null } }));
    expect(tx.candidate.update).not.toHaveBeenCalled();
    expect(tx.jobApplication.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ organizationId: 'tenant-a', candidateId: 'candidate-id', jobOpeningId: 'job-id', stage: 'APPLIED', consentAt: expect.any(Date), stageHistory: { create: { fromStage: null, toStage: 'APPLIED', changedById: null } } }) }));
    expect(tx.publicJobEvent.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ organizationId: 'tenant-a', jobOpeningId: 'job-id', eventType: 'APPLICATION_SUBMISSION' }) }));
  });
});
