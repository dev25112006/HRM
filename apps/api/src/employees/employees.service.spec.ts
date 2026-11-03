import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { EmployeesService } from './employees.service';
import { PrismaService } from '../prisma/prisma.service';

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
      employmentRecord: { create: jest.fn(), findFirst: jest.fn(), update: jest.fn() },
      branch: { findFirst: jest.fn() },
      department: { findFirst: jest.fn() },
      designation: { findFirst: jest.fn() },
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
      providers: [EmployeesService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<EmployeesService>(EmployeesService);
  });

  it('creates an employee and initial employment record', async () => {
    const result = await service.create(user, createDto);

    expect(prisma.user.create).toHaveBeenCalled();
    expect(prisma.employeeProfile.create).toHaveBeenCalled();
    expect(prisma.employmentRecord.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ reason: 'Initial hire' }),
      }),
    );
    expect(result.id).toBe('emp-profile-1');
  });

  it('does not create employment record when employee profile creation fails', async () => {
    prisma.employeeProfile.create.mockRejectedValue(new Error('db fail'));

    await expect(service.create(user, createDto)).rejects.toThrow('db fail');
    expect(prisma.employmentRecord.create).not.toHaveBeenCalled();
  });

  it('rejects duplicate work email', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'existing-user' });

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

  it('rejects history with a non-increasing effective date', async () => {
    prisma.employeeProfile.findFirst.mockResolvedValue(existingProfile);
    prisma.department.findFirst.mockResolvedValue({ id: 'dept-2' });
    prisma.employmentRecord.findFirst.mockResolvedValue({
      id: 'future-record',
      effectiveFrom: new Date('2030-01-01T00:00:00.000Z'),
      effectiveTo: null,
    });

    await expect(service.update(user, 'emp-1', { departmentId: 'dept-2' } as any)).rejects.toThrow(
      'Employment history effective date must be later than the previous record effective date',
    );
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
});