import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { AttendanceService } from './attendance.service';
import { PrismaService } from '../prisma/prisma.service';
import { AttendanceSource } from '@prisma/client';

describe('AttendanceService', () => {
  afterEach(() => {
    jest.useRealTimers();
  });
  let service: AttendanceService;
  let prisma: any;

  const user: any = { sub: 'user-1', email: 'admin@example.com', orgId: 'org-1', role: 'admin', permissions: [], iat: 0, exp: 0 };
  const employee: any = { id: 'emp-1', organizationId: 'org-1', userId: 'user-1', user: { timeZone: 'UTC', firstName: 'Jane', lastName: 'Doe', email: 'jane@example.com' } };
  const shift: any = { id: 'shift-1', organizationId: 'org-1', name: 'Day Shift', startTime: '09:00', endTime: '17:00', crossesMidnight: false, gracePeriodMinutes: 0, breakMinutes: 30, isActive: true };

  beforeEach(async () => {
    prisma = {
      $transaction: jest.fn(async (arg: any) => (Array.isArray(arg) ? Promise.all(arg) : arg(prisma))),
      attendanceRecord: { findUnique: jest.fn(), findFirst: jest.fn(), findMany: jest.fn(), count: jest.fn(), create: jest.fn(), update: jest.fn() },
      employeeProfile: { findFirst: jest.fn() },
      employeeShiftAssignment: { findFirst: jest.fn() },
      shift: { findFirst: jest.fn() },
      auditLog: { create: jest.fn() },
    };
    prisma.employeeProfile.findFirst.mockImplementation(async ({ where }: any) => (where?.id === 'emp-1' || where?.userId === 'user-1') ? employee : null);
    prisma.attendanceRecord.findUnique.mockResolvedValue(null);
    prisma.attendanceRecord.findFirst.mockResolvedValue(null);
    prisma.attendanceRecord.findMany.mockResolvedValue([]);
    prisma.attendanceRecord.count.mockResolvedValue(0);
    prisma.attendanceRecord.create.mockResolvedValue({ id: 'att-1', status: 'PRESENT', lateMinutes: 0 });
    prisma.attendanceRecord.update.mockResolvedValue({ id: 'att-1', status: 'PRESENT' });
    prisma.employeeShiftAssignment.findFirst.mockResolvedValue({ shift });
    prisma.shift.findFirst.mockResolvedValue(shift);
    prisma.auditLog.create.mockResolvedValue({});
    const module: TestingModule = await Test.createTestingModule({ providers: [AttendanceService, { provide: PrismaService, useValue: prisma }] }).compile();
    service = module.get<AttendanceService>(AttendanceService);
  });

  it('rejects duplicate check-in', async () => {
    prisma.attendanceRecord.findUnique.mockResolvedValue({ id: 'existing' });
    await expect(service.checkIn(user, { employeeId: 'emp-1' } as any)).rejects.toThrow('Attendance already recorded for this date');
    expect(prisma.attendanceRecord.create).not.toHaveBeenCalled();
  });

  it('rejects check-out when no open record exists', async () => {
    prisma.attendanceRecord.findFirst.mockResolvedValue(null);
    await expect(service.checkOut(user, { employeeId: 'emp-1' } as any)).rejects.toThrow('No open attendance record found');
  });

  it('rejects check-out before check-in', async () => {
    prisma.attendanceRecord.findFirst.mockResolvedValue({ id: 'att-1', checkInAt: new Date(Date.now() + 60_000), shiftId: 'shift-1', date: new Date('2024-01-01T00:00:00Z'), status: 'PRESENT', notes: null });
    await expect(service.checkOut(user, { employeeId: 'emp-1' } as any)).rejects.toThrow('Check-out must be after check-in');
  });

  it('marks a late check-in', async () => {
    prisma.employeeShiftAssignment.findFirst.mockResolvedValue({ shift: { ...shift, startTime: '00:00', gracePeriodMinutes: 0 } });
    await service.checkIn(user, { employeeId: 'emp-1' } as any);
    expect(prisma.attendanceRecord.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: 'LATE' }) }));
  });

  it('marks an on-time check-in as present', async () => {
    prisma.employeeShiftAssignment.findFirst.mockResolvedValue({ shift: { ...shift, startTime: '23:59', gracePeriodMinutes: 0 } });
    await service.checkIn(user, { employeeId: 'emp-1' } as any);
    expect(prisma.attendanceRecord.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: 'PRESENT', lateMinutes: 0 }) }));
  });

  it('throws when employee is not in tenant', async () => {
    prisma.employeeProfile.findFirst.mockResolvedValue(null);
    await expect(service.checkIn(user, { employeeId: 'other-emp' } as any)).rejects.toThrow('Employee not found');
  });
  it('creates an audit log when correcting attendance', async () => {
    prisma.attendanceRecord.findFirst.mockResolvedValue({
      id: 'att-1',
      organizationId: 'org-1',
      status: 'PRESENT',
      checkInAt: new Date('2024-01-01T08:00:00Z'),
      checkOutAt: new Date('2024-01-01T16:00:00Z'),
      notes: null,
      shiftId: 'shift-1',
      employeeProfile: { user: { timeZone: 'UTC' } },
    });

    await service.update(user, 'att-1', { status: 'PRESENT', reason: 'Correction reason' } as any);

    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'attendance.correct', entityId: 'att-1' }),
      }),
    );
  });

  it('applies search filters to attendance queries', async () => {
    await service.findAll(user, { search: 'Jane', page: 1, pageSize: 20 } as any);

    expect(prisma.attendanceRecord.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId: 'org-1',
          employeeProfile: expect.objectContaining({
            OR: expect.arrayContaining([
              expect.objectContaining({ employeeId: expect.any(Object) }),
              expect.objectContaining({ user: expect.any(Object) }),
            ]),
          }),
        }),
      }),
    );
  });

  it('rejects check-in when attendance already recorded for the same date', async () => {
    prisma.attendanceRecord.findUnique.mockResolvedValue({ id: 'existing-att-1' });
    await expect(service.checkIn(user, { employeeId: 'emp-1' } as any)).rejects.toThrow(
      'Attendance already recorded for this date',
    );
    expect(prisma.attendanceRecord.create).not.toHaveBeenCalled();
  });

  it('rejects check-in for employee not in tenant', async () => {
    prisma.employeeProfile.findFirst.mockResolvedValue(null);
    await expect(service.checkIn(user, { employeeId: 'other-emp' } as any)).rejects.toThrow(
      'Employee not found',
    );
  });

  it('marks late check-in when within grace period but after shift start', async () => {
    prisma.employeeShiftAssignment.findFirst.mockResolvedValue({
      shift: { ...shift, startTime: '09:00', gracePeriodMinutes: 15 },
    });
    await service.checkIn(user, { employeeId: 'emp-1' } as any);
    expect(prisma.attendanceRecord.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'LATE', lateMinutes: expect.any(Number) }),
      }),
    );
  });

  it('marks on-time check-in as present when within grace period', async () => {
    jest.setSystemTime(new Date('2024-01-01T09:10:00.000Z'));
    prisma.employeeShiftAssignment.findFirst.mockResolvedValue({
      shift: { ...shift, startTime: '09:00', gracePeriodMinutes: 15 },
    });
    await service.checkIn(user, { employeeId: 'emp-1' } as any);
    expect(prisma.attendanceRecord.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'PRESENT', lateMinutes: 0 }),
      }),

jest.useRealTimers();

jest.useRealTimers();
    );
  });

  it('handles overnight shift (crosses midnight) for check-out status', async () => {
    prisma.attendanceRecord.findFirst.mockResolvedValue({
      id: 'att-1',
      checkInAt: new Date('2024-01-01T22:00:00Z'),
      shiftId: 'shift-1',
      date: new Date('2024-01-01T00:00:00Z'),
      status: 'PRESENT',
    });
    prisma.shift.findFirst.mockResolvedValue({
      id: 'shift-1',
      name: 'Night Shift',
      startTime: '22:00',
      endTime: '06:00',
      crossesMidnight: true,
      gracePeriodMinutes: 0,
      breakMinutes: 30,
      isActive: true,
    });
    const result = await service.checkOut(user, { employeeId: 'emp-1' } as any);
    expect(result.status).toBe('PRESENT');
    expect(prisma.attendanceRecord.update).toHaveBeenCalled();
  });

  it('marks early leave when check-out before shift end (non-overnight)', async () => {
    jest.setSystemTime(new Date('2024-01-01T16:00:00.000Z'));
    prisma.attendanceRecord.findFirst.mockResolvedValue({
      id: 'att-1',
      checkInAt: new Date('2024-01-01T08:00:00Z'),
      shiftId: 'shift-1',
      date: new Date('2024-01-01T00:00:00Z'),
      status: 'PRESENT',
    });
    prisma.shift.findFirst.mockResolvedValue({
      id: 'shift-1',
      name: 'Day Shift',
      startTime: '09:00',
      endTime: '17:00',
      crossesMidnight: false,
      gracePeriodMinutes: 0,
      breakMinutes: 30,
      isActive: true,
    });
    const result = await service.checkOut(user, { employeeId: 'emp-1' } as any);
    expect(result.status).toBe('EARLY_LEAVE');
    jest.useRealTimers();
  });
  });

  it('rejects check-out when no check-in record exists for employee', async () => {
    prisma.attendanceRecord.findFirst.mockResolvedValue(null);
    await expect(service.checkOut(user, { employeeId: 'emp-1' } as any)).rejects.toThrow(
      'No open attendance record found',
    );
  });

  it('rejects check-out timestamp earlier than check-in timestamp', async () => {
    prisma.attendanceRecord.findFirst.mockResolvedValue({
      id: 'att-1',
      checkInAt: new Date(Date.now() + 60_000),
      shiftId: 'shift-1',
      date: new Date('2024-01-01T00:00:00Z'),
      status: 'PRESENT',
    });
    await expect(service.checkOut(user, { employeeId: 'emp-1' } as any)).rejects.toThrow(
      'Check-out must be after check-in',
    );
  });

  it('creates attendance record with correct source and notes', async () => {
    prisma.employeeShiftAssignment.findFirst.mockResolvedValue({ shift });
    await service.checkIn(user, { employeeId: 'emp-1', source: AttendanceSource.MANUAL, notes: 'Admin check-in' } as any);
    expect(prisma.attendanceRecord.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          source: AttendanceSource.MANUAL,
          notes: 'Admin check-in',
        }),
      }),
    );
  });

  it('handles employee with custom timeZone for check-in', async () => {
    prisma.employeeProfile.findFirst.mockResolvedValue({
      ...employee,
      user: { ...employee.user, timeZone: 'America/New_York' },
    });
    prisma.employeeShiftAssignment.findFirst.mockResolvedValue({ shift: { ...shift, startTime: '09:00', gracePeriodMinutes: 0 } });
    await service.checkIn(user, { employeeId: 'emp-1' } as any);
    expect(prisma.attendanceRecord.create).toHaveBeenCalled();
  });
  });
