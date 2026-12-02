import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { EmployeesService } from './employees.service';
import { PrismaService } from '../prisma/prisma.service';
import { PlanEntitlementService } from '../services/plan-entitlement.service';

describe('EmployeesService', () => {
  let service: EmployeesService;
  let prisma: any;

  const user: any = {
    sub: 'user-1',
    email: 'admin@example.com',
    orgId: 'org-1',
    role: 'admin',
    permissions: [],
    iat: 0,
    exp: 0,
  };

  const existingProfile: any = {
    id: 'emp-1',
    userId: 'user-emp',
    organizationId: 'org-1',
    employeeId: 'EMP-0001',
    departmentId: 'dept-1',
    branchId: 'branch-1',
    designationId: 'des-1',
    employmentType: 'FULL_TIME',
    employmentStatus: 'ACTIVE',
    deletedAt: null,
    user: { id: 'user-emp', email: 'old@example.com' },
  };

  const createDto: any = {
    firstName: 'John',
    lastName: 'Doe',
    workEmail: 'john@example.com',
    hireDate: '2024-01-01',
    employmentType: 'FULL_TIME',
    branchId: 'branch-1',
    departmentId: 'dept-1',
    designationId: 'des-1',
    managerId: 'mgr-1',
    employeeId: 'EMP-0002',
  };

  beforeEach(async () => {
    prisma = {
      $transaction: jest.fn(async (cb: any) => cb(prisma)),
      $queryRaw: jest.fn((query: TemplateStringsArray, employeeId?: string) => {
        const sql = query.join('');
        if (sql.includes('FOR UPDATE')) {
          return Promise.resolve(employeeId === 'missing' ? [] : [{ id: employeeId }]);
        }
        if (sql.includes('clock_timestamp')) {
          return Promise.resolve([{ now: new Date('2024-06-01T10:00:00.000Z') }]);
        }
        return Promise.resolve([]);
      }),
      user: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      employeeProfile: {
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
      role: { findFirst: jest.fn().mockResolvedValue({ id: 'role-employee' }) },
      organizationInvitation: { create: jest.fn().mockResolvedValue({ id: 'invite-1', expiresAt: new Date('2024-02-01T00:00:00Z') }) },
      organizationMembership: { count: jest.fn().mockResolvedValue(1), create: jest.fn().mockResolvedValue({}) },
      employmentRecord: { create: jest.fn(), findFirst: jest.fn(), update: jest.fn() },
      branch: { findFirst: jest.fn() },
      department: { findFirst: jest.fn() },
      designation: { findFirst: jest.fn() },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };

    prisma.branch.findFirst.mockResolvedValue({ id: 'branch-1' });
    prisma.department.findFirst.mockResolvedValue({ id: 'dept-1' });
    prisma.designation.findFirst.mockResolvedValue({ id: 'des-1' });
    prisma.employeeProfile.findFirst.mockImplementation(async ({ where }: any) => {
      if (where?.id === 'mgr-1') return { id: 'mgr-1' };
      return null;
    });
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.findFirst.mockResolvedValue(null);
    prisma.employeeProfile.count.mockResolvedValue(0);
    prisma.user.create.mockResolvedValue({ id: 'new-user' });
    prisma.employeeProfile.create.mockResolvedValue({ id: 'emp-profile-1', employeeId: 'EMP-0002' });
    prisma.employmentRecord.create.mockResolvedValue({});
    prisma.employmentRecord.findFirst.mockResolvedValue(null);
    prisma.employmentRecord.update.mockResolvedValue({});
    prisma.employeeProfile.update.mockResolvedValue({ id: 'emp-1', employeeId: 'EMP-0001' });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmployeesService,
        { provide: PrismaService, useValue: prisma },
        { provide: PlanEntitlementService, useValue: { countBillableUsers: jest.fn().mockResolvedValue(0), enforceRegisteredUserLimit: jest.fn().mockResolvedValue(undefined), countBillableEmployees: jest.fn().mockResolvedValue(0), enforceEmployeeLimit: jest.fn().mockResolvedValue(undefined) } },
      ],
    }).compile();

    service = module.get<EmployeesService>(EmployeesService);
  });

  it('creates an employee and initial employment record', async () => {
    const result = await service.create(user, createDto);

    expect(prisma.user.create).toHaveBeenCalled();
    expect(prisma.employeeProfile.create).toHaveBeenCalled();
    expect(prisma.employeeProfile.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ organizationId: 'org-1', employeeId: 'EMP-0002' }) }));
    expect(prisma.organizationMembership.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ userId: 'new-user', organizationId: 'org-1', roleId: 'role-employee' }) }));
    expect(prisma.organizationInvitation.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ organizationId: 'org-1', email: 'john@example.com', roleId: 'role-employee', status: 'PENDING' }) }));
    expect(prisma.employmentRecord.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ reason: 'Initial hire' }),
      }),
    );
    expect(result.id).toBe('emp-profile-1');
    expect(result.invitation.delivery).toBe('MANUAL_LINK');
  });

  it('maps a concurrent email uniqueness violation to a useful conflict', async () => {
    const { Prisma } = await import('@prisma/client');
    prisma.user.create.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: 'test', meta: { target: ['email'] } }));
    await expect(service.create(user, createDto)).rejects.toThrow('Email already in use');
    expect(prisma.employeeProfile.create).not.toHaveBeenCalled();
  });

  it('imports valid employee rows while reporting invalid rows independently', async () => {
    const csv = 'firstName,lastName,workEmail,hireDate,employmentType\nAsha,Shah,asha@example.com,2026-01-01,FULL_TIME\nNoah,Lee,not-an-email,2026-01-02,FULL_TIME\n';
    const result = await service.importCsv(user, { buffer: Buffer.from(csv), size: Buffer.byteLength(csv), mimetype: 'text/csv', originalname: 'staff.csv' });
    expect(result).toMatchObject({ total: 2, created: 1, duplicate: 0, failed: 1, invitations: 'manual_links_included' });
    expect(prisma.employeeProfile.create).toHaveBeenCalledTimes(1);
    expect(prisma.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ action: 'employee.csv_import', organizationId: 'org-1' }) }));
  });

  it('previews employee rows without writing records or audit events', async () => {
    const csv = 'firstName,lastName,workEmail,hireDate,employmentType\nAsha,Shah,asha@example.com,2026-01-01,FULL_TIME\n';
    const result = await service.previewImport(user, { buffer: Buffer.from(csv), size: Buffer.byteLength(csv), mimetype: 'text/csv', originalname: 'staff.csv' });
    expect(result).toMatchObject({ total: 1, valid: 1, created: 0, duplicate: 0, failed: 0, preview: true });
    expect(prisma.employeeProfile.create).not.toHaveBeenCalled();
    expect(prisma.user.create).not.toHaveBeenCalled();
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('classifies existing work email as a duplicate for safe retry', async () => {
    prisma.user.findFirst.mockResolvedValueOnce({ id: 'existing-user' });
    const csv = 'firstName,lastName,workEmail,hireDate,employmentType\nAsha,Shah,asha@example.com,2026-01-01,FULL_TIME\n';
    const result = await service.importCsv(user, { buffer: Buffer.from(csv), size: Buffer.byteLength(csv), mimetype: 'text/csv', originalname: 'staff.csv' });
    expect(result).toMatchObject({ created: 0, duplicate: 1, failed: 0 });
    expect(prisma.employeeProfile.create).not.toHaveBeenCalled();
  });

  it('rejects a department reference outside the current organization', async () => {
    prisma.department.findFirst.mockResolvedValueOnce(null);
    const departmentId = '99999999-9999-4999-8999-999999999999';
    const csv = `firstName,lastName,workEmail,hireDate,employmentType,departmentId\nAsha,Shah,asha@example.com,2026-01-01,FULL_TIME,${departmentId}\n`;
    const result = await service.importCsv(user, { buffer: Buffer.from(csv), size: Buffer.byteLength(csv), mimetype: 'text/csv', originalname: 'staff.csv' });
    expect(result.failed).toBe(1);
    expect(prisma.department.findFirst).toHaveBeenCalledWith({ where: { id: departmentId, organizationId: 'org-1', deletedAt: null } });
    expect(prisma.employeeProfile.create).not.toHaveBeenCalled();
  });

  it('requires authenticated organization context for CSV imports', async () => {
    const csv = 'firstName,lastName,workEmail,hireDate,employmentType\nAsha,Shah,asha@example.com,2026-01-01,FULL_TIME\n';
    await expect(service.importCsv({ ...user, orgId: undefined }, { buffer: Buffer.from(csv), size: Buffer.byteLength(csv), mimetype: 'text/csv', originalname: 'staff.csv' })).rejects.toThrow('No organization context');
  });

  it('does not create employment record when employee profile creation fails', async () => {
    prisma.employeeProfile.create.mockRejectedValue(new Error('db fail'));

    await expect(service.create(user, createDto)).rejects.toThrow('db fail');
    expect(prisma.employmentRecord.create).not.toHaveBeenCalled();
  });

  it('rejects duplicate work email', async () => {
    prisma.user.findFirst.mockResolvedValue({ id: 'existing-user' });

    await expect(service.create(user, createDto)).rejects.toThrow('Email already in use');
    expect(prisma.employeeProfile.create).not.toHaveBeenCalled();
  });

  it('rejects self-manager during update', async () => {
    prisma.employeeProfile.findFirst.mockResolvedValue(existingProfile);

    await expect(
      service.update(user, 'emp-1', { firstName: 'New', managerId: 'emp-1' } as any),
    ).rejects.toThrow('Employee cannot be their own manager');
    expect(prisma.employeeProfile.update).not.toHaveBeenCalled();
  });

  it('records employment history for supported changes', async () => {
    prisma.employeeProfile.findFirst.mockResolvedValue(existingProfile);
    prisma.department.findFirst.mockResolvedValue({ id: 'dept-2' });

    await service.update(user, 'emp-1', { departmentId: 'dept-2' } as any);

    expect(prisma.employmentRecord.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          departmentId: 'dept-2',
          reason: 'Profile update',
        }),
      }),
    );
  });

  it('does not record employment history for an unchanged update', async () => {
    prisma.employeeProfile.findFirst.mockResolvedValue(existingProfile);

    await service.update(user, 'emp-1', { firstName: 'NewName' } as any);

    expect(prisma.employmentRecord.create).not.toHaveBeenCalled();
  });

  it('rejects identity updates for users shared across organizations', async () => {
    prisma.employeeProfile.findFirst.mockResolvedValue(existingProfile);
    prisma.organizationMembership.count.mockResolvedValue(2);

    await expect(service.update(user, 'emp-1', { firstName: 'NewName' } as any)).rejects.toThrow(
      'Cannot update shared account identity from an organization profile',
    );

    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(prisma.employeeProfile.update).not.toHaveBeenCalled();
  });

  it('rolls back update when history creation fails', async () => {
    prisma.employeeProfile.findFirst.mockResolvedValue(existingProfile);
    prisma.department.findFirst.mockResolvedValue({ id: 'dept-2' });
    prisma.employmentRecord.create.mockRejectedValue(new Error('history fail'));

    await expect(service.update(user, 'emp-1', { departmentId: 'dept-2' } as any)).rejects.toThrow(
      'history fail',
    );
  });

  it('closes the previous open employment record when creating history', async () => {
    prisma.employeeProfile.findFirst.mockResolvedValue(existingProfile);
    prisma.department.findFirst.mockResolvedValue({ id: 'dept-2' });
    prisma.employmentRecord.findFirst.mockResolvedValue({
      id: 'prev-record',
      effectiveFrom: new Date('2024-01-01T00:00:00.000Z'),
      effectiveTo: null,
    });

    await service.update(user, 'emp-1', { departmentId: 'dept-2', hireDate: '2024-06-01' } as any);

    expect(prisma.employmentRecord.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'prev-record' },
        data: { effectiveTo: expect.any(Date) },
      }),
    );
  });

  it('uses a new server timestamp for a status edit without changing the original hire date', async () => {
    const originalHireDate = new Date('2024-01-01T00:00:00.000Z');
    const previousEffectiveFrom = new Date('2024-01-01T00:00:00.000Z');
    const expectedEffectiveFrom = new Date('2024-06-01T10:00:00.000Z');
    prisma.employeeProfile.findFirst.mockResolvedValue({
      ...existingProfile,
      hireDate: originalHireDate,
    });
    prisma.employmentRecord.findFirst.mockResolvedValue({
      id: 'previous-record',
      effectiveFrom: previousEffectiveFrom,
      effectiveTo: null,
    });

    await service.update(user, 'emp-1', {
      hireDate: '2024-01-01',
      employmentStatus: 'TERMINATED',
    } as any);

    expect(prisma.employeeProfile.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ hireDate: originalHireDate }),
      }),
    );
    expect(prisma.employmentRecord.update).toHaveBeenCalledWith({
      where: { id: 'previous-record' },
      data: { effectiveTo: expectedEffectiveFrom },
    });
    expect(prisma.employmentRecord.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          effectiveFrom: expectedEffectiveFrom,
          employmentStatus: 'TERMINATED',
        }),
      }),
    );
  });

  it('rolls back user update when profile update fails', async () => {
    prisma.employeeProfile.findFirst.mockResolvedValue(existingProfile);
    prisma.employeeProfile.update.mockRejectedValue(new Error('profile fail'));

    await expect(service.update(user, 'emp-1', { firstName: 'New' } as any)).rejects.toThrow(
      'profile fail',
    );
    expect(prisma.user.update).toHaveBeenCalled();
  });

  it('rejects duplicate work email during update', async () => {
    prisma.employeeProfile.findFirst.mockResolvedValue(existingProfile);
    prisma.user.findFirst.mockResolvedValue({ id: 'other-user' });

    await expect(
      service.update(user, 'emp-1', { workEmail: 'taken@example.com' } as any),
    ).rejects.toThrow('Email already in use');
    expect(prisma.employeeProfile.update).not.toHaveBeenCalled();
  });

  it('throws when user has no organization context', async () => {
    await expect(
      service.update({ ...user, orgId: null }, 'emp-1', { firstName: 'New' } as any),
    ).rejects.toThrow('No organization context');
  });

  it('rejects a future-dated open history record without updating profile or history', async () => {
    prisma.employeeProfile.findFirst.mockResolvedValue(existingProfile);
    prisma.department.findFirst.mockResolvedValue({ id: 'dept-2' });
    prisma.employmentRecord.findFirst.mockResolvedValue({
      id: 'future-record',
      effectiveFrom: new Date('2030-01-01T00:00:00.000Z'),
      effectiveTo: null,
    });

    await expect(service.update(user, 'emp-1', { departmentId: 'dept-2' } as any)).rejects.toThrow(
      new ConflictException(
        'Cannot record an employment change because the current employment history is future-dated',
      ),
    );
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(prisma.employeeProfile.update).not.toHaveBeenCalled();
    expect(prisma.employmentRecord.update).not.toHaveBeenCalled();
    expect(prisma.employmentRecord.create).not.toHaveBeenCalled();
  });

  it('only considers the latest open record for closure', async () => {
    prisma.employeeProfile.findFirst.mockResolvedValue(existingProfile);
    prisma.department.findFirst.mockResolvedValue({ id: 'dept-2' });
    prisma.employmentRecord.findFirst.mockResolvedValue({
      id: 'latest-open-record',
      effectiveFrom: new Date('2024-01-01T00:00:00.000Z'),
      effectiveTo: null,
    });

    await service.update(user, 'emp-1', { departmentId: 'dept-2', hireDate: '2024-06-01' } as any);

    expect(prisma.employmentRecord.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
      }),
    );
    expect(prisma.employmentRecord.update).toHaveBeenCalledTimes(1);
  });

  it('records history and closes previous record on status change', async () => {
    prisma.employeeProfile.findFirst.mockResolvedValue(existingProfile);
    prisma.employmentRecord.findFirst.mockResolvedValue({
      id: 'prev-status-record',
      effectiveFrom: new Date('2024-01-01T00:00:00.000Z'),
      effectiveTo: null,
    });

    await service.updateStatus(user, 'emp-1', { status: 'TERMINATED' } as any);

    expect(prisma.employmentRecord.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'prev-status-record' },
        data: { effectiveTo: expect.any(Date) },
      }),
    );
    expect(prisma.employmentRecord.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          employmentStatus: 'TERMINATED',
          reason: 'Status change',
        }),
      }),
    );
  });

  it('records two same-day status changes in chronological order', async () => {
    const originalEffectiveFrom = new Date('2024-01-01T00:00:00.000Z');
    let currentStatus = 'ACTIVE';
    let currentRecord = {
      id: 'initial-record',
      effectiveFrom: originalEffectiveFrom,
      effectiveTo: null as Date | null,
    };
    const historyUpdates: Array<{ where: { id: string }; data: { effectiveTo: Date } }> = [];
    const historyCreates: Array<{ data: { effectiveFrom: Date; employmentStatus: string } }> = [];

    prisma.employeeProfile.findFirst.mockImplementation(async ({ where }: any) => {
      if (where?.id === 'mgr-1') return { id: 'mgr-1' };
      return { ...existingProfile, employmentStatus: currentStatus };
    });
    prisma.employeeProfile.update.mockImplementation(async ({ data }: any) => {
      currentStatus = data.employmentStatus;
      return { ...existingProfile, employmentStatus: currentStatus };
    });
    prisma.employmentRecord.findFirst.mockImplementation(async () => currentRecord);
    prisma.employmentRecord.update.mockImplementation(async (args: any) => {
      historyUpdates.push(args);
      currentRecord = { ...currentRecord, effectiveTo: args.data.effectiveTo };
      return currentRecord;
    });
    prisma.employmentRecord.create.mockImplementation(async (args: any) => {
      historyCreates.push(args);
      currentRecord = {
        id: `record-${historyCreates.length}`,
        effectiveFrom: args.data.effectiveFrom,
        effectiveTo: null,
      };
      return currentRecord;
    });

    await service.updateStatus(user, 'emp-1', { status: 'TERMINATED' } as any);
    await service.updateStatus(user, 'emp-1', { status: 'ACTIVE' } as any);

    expect(historyCreates).toHaveLength(2);
    expect(historyCreates[0].data.effectiveFrom.toISOString()).toBe('2024-06-01T10:00:00.000Z');
    expect(historyCreates[1].data.effectiveFrom.toISOString()).toBe('2024-06-01T10:00:00.001Z');
    expect(historyUpdates).toEqual([
      { where: { id: 'initial-record' }, data: { effectiveTo: historyCreates[0].data.effectiveFrom } },
      { where: { id: 'record-1' }, data: { effectiveTo: historyCreates[1].data.effectiveFrom } },
    ]);
  });

  it('advances the effective time by database precision when the clock collides', async () => {
    const clockTime = new Date('2024-06-01T10:00:00.000Z');
    const previousEffectiveFrom = new Date(clockTime);
    prisma.employeeProfile.findFirst.mockResolvedValue(existingProfile);
    prisma.employmentRecord.findFirst.mockResolvedValue({
      id: 'same-millisecond-record',
      effectiveFrom: previousEffectiveFrom,
      effectiveTo: null,
    });

    await service.updateStatus(user, 'emp-1', { status: 'TERMINATED' } as any);

    expect(prisma.employmentRecord.update).toHaveBeenCalledWith({
      where: { id: 'same-millisecond-record' },
      data: { effectiveTo: new Date('2024-06-01T10:00:00.001Z') },
    });
    expect(prisma.employmentRecord.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          effectiveFrom: new Date('2024-06-01T10:00:00.001Z'),
        }),
      }),
    );
  });

  it('does not record history when status is unchanged', async () => {
    prisma.employeeProfile.findFirst.mockResolvedValue(existingProfile);

    await service.updateStatus(user, 'emp-1', { status: 'ACTIVE' } as any);

    expect(prisma.employmentRecord.create).not.toHaveBeenCalled();
  });

  it('throws when employee is not found', async () => {
    prisma.employeeProfile.findFirst.mockResolvedValue(null);

    await expect(service.update(user, 'missing', { firstName: 'New' } as any)).rejects.toThrow(
      'Employee not found',
    );
    expect(prisma.employeeProfile.update).not.toHaveBeenCalled();
  });

  it('limits employee profile lookups to the authenticated employee', async () => {
    const employeeUser = {
      ...user,
      sub: 'employee-user',
      role: 'employee',
    };
    prisma.employeeProfile.findFirst.mockResolvedValue(null);

    await expect(service.findOne(employeeUser, 'another-employee')).rejects.toThrow(
      'Employee not found',
    );

    expect(prisma.employeeProfile.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'another-employee',
          organizationId: 'org-1',
          deletedAt: null,
          userId: 'employee-user',
        },
      }),
    );
  });

  it('loads the signed-in employee profile without accepting an employee id', async () => {
    const employeeUser = { ...user, sub: 'employee-user', role: 'employee' };
    prisma.employeeProfile.findFirst.mockResolvedValue({ id: 'self-profile', employeeId: 'EMP-0007', user: { id: 'employee-user' } });
    await expect(service.findMe(employeeUser)).resolves.toMatchObject({ id: 'self-profile' });
    expect(prisma.employeeProfile.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: 'employee-user', organizationId: 'org-1', deletedAt: null } }));
  });
});
