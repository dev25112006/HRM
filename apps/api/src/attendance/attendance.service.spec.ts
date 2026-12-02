import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { AttendanceService } from './attendance.service';
import { PrismaService } from '../prisma/prisma.service';
import { AttendanceSource } from '@prisma/client';
import { AttendanceEvidenceStorage } from './attendance-evidence.storage';
import { NotificationsService } from '../notifications/notifications.service';

describe('AttendanceService', () => {
  afterEach(() => {
    jest.useRealTimers();
  });
  let service: AttendanceService;
  let prisma: any;
  let evidence: { save: jest.Mock; read: jest.Mock; remove: jest.Mock };
  let rawCheckIn: AttendanceService['checkIn'];
  let rawCheckOut: AttendanceService['checkOut'];
  const testImage: any = { buffer: Buffer.from('image'), size: 5, mimetype: 'image/jpeg', originalname: 'camera.jpg' };

  const user: any = { sub: 'user-1', email: 'employee@example.com', orgId: 'org-1', role: 'org_admin', permissions: [], iat: 0, exp: 0 };
  const employee: any = { id: 'emp-1', organizationId: 'org-1', userId: 'user-1', user: { timeZone: 'UTC', firstName: 'Jane', lastName: 'Doe', email: 'jane@example.com' } };
  const otherEmployee: any = { id: 'emp-2', organizationId: 'org-1', userId: 'user-2', user: { timeZone: 'UTC', firstName: 'John', lastName: 'Smith', email: 'john@example.com' } };
  const shift: any = { id: 'shift-1', organizationId: 'org-1', name: 'Day Shift', startTime: '09:00', endTime: '17:00', crossesMidnight: false, gracePeriodMinutes: 0, breakMinutes: 30, isActive: true };

  beforeEach(async () => {
    prisma = {
      $transaction: jest.fn(async (arg: any) => (Array.isArray(arg) ? Promise.all(arg) : arg(prisma))),
      attendanceRecord: { findUnique: jest.fn(), findFirst: jest.fn(), findMany: jest.fn(), groupBy: jest.fn(), count: jest.fn(), create: jest.fn(), update: jest.fn() },
      employeeProfile: { findFirst: jest.fn(), count: jest.fn().mockResolvedValue(2) },
      organizationMembership: { findMany: jest.fn().mockResolvedValue([]) },
      employeeShiftAssignment: { findFirst: jest.fn() },
      shift: { findFirst: jest.fn() },
      auditLog: { create: jest.fn() },
      tenantSubscription: { findUnique: jest.fn().mockResolvedValue({ plan: { key: 'professional', entitlements: { attendanceLocationRequired: false } }, entitlements: { attendanceLocationRequired: false } }) },
    };
    prisma.employeeProfile.findFirst.mockImplementation(async ({ where }: any) => {
      if (where?.id === 'emp-1' || where?.userId === 'user-1') return employee;
      if (where?.id === 'emp-2' || where?.userId === 'user-2') return otherEmployee;
      return null;
    });
    prisma.attendanceRecord.findUnique.mockResolvedValue(null);
    prisma.attendanceRecord.findFirst.mockResolvedValue(null);
    prisma.attendanceRecord.findMany.mockResolvedValue([]);
    prisma.attendanceRecord.groupBy.mockResolvedValue([]);
    prisma.attendanceRecord.count.mockResolvedValue(0);
    prisma.attendanceRecord.create.mockResolvedValue({ id: 'att-1', status: 'PRESENT', lateMinutes: 0 });
    prisma.attendanceRecord.update.mockResolvedValue({ id: 'att-1', status: 'PRESENT' });
    prisma.employeeShiftAssignment.findFirst.mockResolvedValue({ shift });
    prisma.shift.findFirst.mockResolvedValue(shift);
    prisma.auditLog.create.mockResolvedValue({});
    evidence = { save: jest.fn().mockResolvedValue('proof.jpg'), read: jest.fn(), remove: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({ providers: [AttendanceService, { provide: PrismaService, useValue: prisma }, { provide: AttendanceEvidenceStorage, useValue: evidence }, { provide: NotificationsService, useValue: { createForRecipients: jest.fn().mockResolvedValue(undefined) } }] }).compile();
    service = module.get<AttendanceService>(AttendanceService);
    rawCheckIn = service.checkIn.bind(service);
    service.checkIn = ((...args: Parameters<AttendanceService['checkIn']>) => rawCheckIn(args[0], args[1], args[2] ?? testImage, args[3])) as AttendanceService['checkIn'];
    rawCheckOut = service.checkOut.bind(service);
    service.checkOut = ((...args: Parameters<AttendanceService['checkOut']>) => rawCheckOut(args[0], args[1], args[2] ?? testImage, args[3])) as AttendanceService['checkOut'];
  });

  it('rejects duplicate check-in', async () => {
    prisma.attendanceRecord.findUnique.mockResolvedValue({ id: 'existing' });
    await expect(service.checkIn(user, { employeeId: 'emp-1' } as any)).rejects.toThrow('Attendance already recorded for this date');
    expect(prisma.attendanceRecord.create).not.toHaveBeenCalled();
  });

  it('requires an attendance image even when Professional location is optional', async () => {
    await expect(rawCheckIn(user, {} as any)).rejects.toThrow('Attendance photo is required');
    expect(prisma.attendanceRecord.create).not.toHaveBeenCalled();
  });

  it('allows Professional attendance with an image and no location', async () => {
    await rawCheckIn(user, {} as any, testImage);
    expect(prisma.attendanceRecord.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ checkInImageRef: 'proof.jpg', checkInLatitude: undefined }) }));
  });

  it('does not accept or persist GPS evidence on Professional', async () => {
    const dto = { latitude: 12.3, longitude: 77.5, accuracy: 9, locationCapturedAt: new Date().toISOString() } as any;
    await expect(rawCheckIn(user, dto, testImage)).rejects.toThrow('GPS attendance is available with Enterprise');
    expect(evidence.save).not.toHaveBeenCalled();
    expect(prisma.attendanceRecord.create).not.toHaveBeenCalled();
  });

  it('requires Enterprise location and validates the authenticated tenant subscription', async () => {
    prisma.tenantSubscription.findUnique.mockResolvedValue({ plan: { key: 'enterprise', entitlements: {} }, entitlements: { attendanceLocationRequired: true } });
    await expect(rawCheckIn(user, {} as any, testImage)).rejects.toThrow('This plan requires a current location');
    expect(prisma.tenantSubscription.findUnique).toHaveBeenCalledWith({ where: { organizationId: 'org-1' }, include: { plan: true } });
  });

  it('accepts Enterprise attendance with image and valid location, and rejects image omission', async () => {
    prisma.tenantSubscription.findUnique.mockResolvedValue({ plan: { key: 'enterprise', entitlements: {} }, entitlements: { attendanceLocationRequired: true } });
    const dto = { latitude: 12.3, longitude: 77.5, accuracy: 9, locationCapturedAt: new Date().toISOString() } as any;
    await rawCheckIn(user, dto, testImage);
    expect(prisma.attendanceRecord.create).toHaveBeenCalled();
    await expect(rawCheckIn(user, dto)).rejects.toThrow('Attendance photo is required');
    await expect(rawCheckOut(user, dto)).rejects.toThrow('Attendance photo is required');
  });

  it('persists employee check-in image and location proof', async () => {
    prisma.tenantSubscription.findUnique.mockResolvedValue({ plan: { key: 'enterprise', entitlements: {} }, entitlements: { attendanceLocationRequired: true } });
    const employeeUser = { ...user, role: 'employee' };
    const image = { buffer: Buffer.from('image'), size: 5, mimetype: 'image/jpeg', originalname: 'camera.jpg' };
    await service.checkIn(employeeUser, { latitude: 12.3, longitude: 77.5, accuracy: 9, locationCapturedAt: new Date().toISOString() } as any, image);
    expect(evidence.save).toHaveBeenCalledWith(image);
    expect(prisma.attendanceRecord.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ checkInImageRef: 'proof.jpg', checkInLatitude: 12.3, checkInLongitude: 77.5, checkInAccuracy: 9 }) }));
  });

  it('persists employee check-out image and location proof', async () => {
    prisma.tenantSubscription.findUnique.mockResolvedValue({ plan: { key: 'enterprise', entitlements: {} }, entitlements: { attendanceLocationRequired: true } });
    const employeeUser = { ...user, role: 'employee' };
    const image = { buffer: Buffer.from('image'), size: 5, mimetype: 'image/jpeg', originalname: 'camera.jpg' };
    prisma.attendanceRecord.findFirst.mockResolvedValue({ id: 'att-1', checkInAt: new Date(Date.now() - 60_000), shiftId: 'shift-1', date: new Date(), status: 'PRESENT', notes: null });
    const result = await service.checkOut(employeeUser, { latitude: 12.3, longitude: 77.5, accuracy: 9, locationCapturedAt: new Date().toISOString() } as any, image);
    expect(result.id).toBe('att-1');
    expect(evidence.save).toHaveBeenCalledWith(image);
    expect(prisma.attendanceRecord.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'att-1', checkOutAt: null }, data: expect.objectContaining({ checkOutImageRef: 'proof.jpg', checkOutLatitude: 12.3, checkOutLongitude: 77.5, checkOutAccuracy: 9 }) }));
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
    expect(prisma.employeeProfile.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'other-emp', organizationId: 'org-1', deletedAt: null } }),
    );
  });

  it('resolves check-in without employeeId to the authenticated employee', async () => {
    await service.checkIn(user, {} as any);
    expect(prisma.employeeProfile.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'user-1', organizationId: 'org-1', deletedAt: null } }),
    );
    expect(prisma.attendanceRecord.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ employeeProfileId: 'emp-1' }) }),
    );
  });

  it('allows check-in with an explicit self employeeId', async () => {
    await service.checkIn(user, { employeeId: 'emp-1' } as any);
    expect(prisma.attendanceRecord.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ employeeProfileId: 'emp-1' }) }),
    );
  });

  it('denies check-in for another employee without attendance.manage', async () => {
    await expect(service.checkIn(user, { employeeId: 'emp-2' } as any)).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.attendanceRecord.create).not.toHaveBeenCalled();
  });

  it('denies check-out for another employee without attendance.manage', async () => {
    await expect(service.checkOut(user, { employeeId: 'emp-2' } as any)).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.attendanceRecord.findFirst).not.toHaveBeenCalled();
  });

  it('allows check-out for the authenticated employee', async () => {
    prisma.attendanceRecord.findFirst.mockResolvedValue({
      id: 'att-1',
      checkInAt: new Date(Date.now() - 60_000),
      shiftId: 'shift-1',
      date: new Date('2024-01-01T00:00:00Z'),
      status: 'PRESENT',
      notes: null,
    });
    await service.checkOut(user, {} as any);
    expect(prisma.employeeProfile.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'user-1', organizationId: 'org-1', deletedAt: null } }),
    );
    expect(prisma.attendanceRecord.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ organizationId: 'org-1', employeeProfileId: 'emp-1' }) }),
    );
  });

  it('allows attendance.manage to check in and out another employee', async () => {
    const manager = { ...user, permissions: ['attendance.manage'] };
    await service.checkIn(manager, { employeeId: 'emp-2' } as any);
    prisma.attendanceRecord.findFirst.mockResolvedValue({
      id: 'att-2',
      checkInAt: new Date(Date.now() - 60_000),
      shiftId: 'shift-1',
      date: new Date('2024-01-01T00:00:00Z'),
      status: 'PRESENT',
      notes: null,
    });
    await service.checkOut(manager, { employeeId: 'emp-2' } as any);
    expect(prisma.attendanceRecord.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ employeeProfileId: 'emp-2' }) }),
    );
    expect(prisma.attendanceRecord.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ organizationId: 'org-1', employeeProfileId: 'emp-2' }) }),
    );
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
          employeeProfileId: 'emp-1',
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

  it('scopes employee attendance history to the authenticated employee', async () => {
    await service.employeeHistory(user, 'emp-1', {} as any);
    expect(prisma.attendanceRecord.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId: 'org-1', employeeProfileId: 'emp-1' },
      }),
    );
    await expect(service.employeeHistory(user, 'emp-2', {} as any)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.findAll(user, { employeeId: 'emp-2' } as any)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('scopes attendance record and summary reads to the authenticated employee', async () => {
    prisma.attendanceRecord.findFirst.mockResolvedValue({
      id: 'att-1',
      employeeProfile: { user: { firstName: 'Jane', lastName: 'Doe', email: 'jane@example.com' } },
    });
    await service.findOne(user, 'att-1');
    expect(prisma.attendanceRecord.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'att-1',
          organizationId: 'org-1',
          employeeProfile: { userId: 'user-1' },
        }),
      }),
    );
    await service.summary(user);
    expect(prisma.attendanceRecord.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ organizationId: 'org-1', employeeProfileId: 'emp-1' }),
      }),
    );
    expect(prisma.employeeProfile.count).not.toHaveBeenCalled();
  });

  it('counts personal check-in state rather than treating any record as checked in', async () => {
    prisma.attendanceRecord.groupBy.mockResolvedValueOnce([
      { status: 'ON_LEAVE', _count: { _all: 1 } },
    ]);
    const result = await service.summary(user);
    expect(result).toMatchObject({ totalEmployees: 1, totalRecords: 1, onLeave: 1, notCheckedIn: 1 });
    expect(prisma.employeeProfile.count).not.toHaveBeenCalled();
  });

  it('keeps attendance reads organization-wide for attendance.manage', async () => {
    const manager = { ...user, permissions: ['attendance.manage'] };
    await service.findAll(manager, {} as any);
    expect(prisma.attendanceRecord.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { organizationId: 'org-1' } }),
    );
    await service.employeeHistory(manager, 'emp-2', {} as any);
    expect(prisma.attendanceRecord.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { organizationId: 'org-1', employeeProfileId: 'emp-2' } }),
    );
  });

  it('allows organization attendance summaries for HR users with attendance.view', async () => {
    const hrManager = { ...user, role: 'hr_manager', permissions: ['attendance.view'] };
    await service.summary(hrManager);
    expect(prisma.attendanceRecord.groupBy).toHaveBeenCalledWith(expect.objectContaining({ where: { organizationId: 'org-1', date: expect.any(Date) } }));
    expect(prisma.employeeProfile.findFirst).not.toHaveBeenCalled();
    expect(prisma.employeeProfile.count).toHaveBeenCalledWith({ where: { organizationId: 'org-1', deletedAt: null } });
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
    jest.useFakeTimers().setSystemTime(new Date('2024-01-01T09:16:00.000Z'));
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
    jest.useFakeTimers().setSystemTime(new Date('2024-01-01T09:10:00.000Z'));
    prisma.employeeShiftAssignment.findFirst.mockResolvedValue({
      shift: { ...shift, startTime: '09:00', gracePeriodMinutes: 15 },
    });
    await service.checkIn(user, { employeeId: 'emp-1' } as any);
    expect(prisma.attendanceRecord.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'PRESENT', lateMinutes: 0 }),
      }),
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
    jest.useFakeTimers().setSystemTime(new Date('2024-01-01T16:00:00.000Z'));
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
    prisma.attendanceRecord.update.mockResolvedValueOnce({ id: 'att-1', status: 'EARLY_LEAVE' });
    const result = await service.checkOut(user, { employeeId: 'emp-1' } as any);
    expect(result.status).toBe('EARLY_LEAVE');
    expect(prisma.attendanceRecord.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'EARLY_LEAVE' }) }),
    );
    jest.useRealTimers();
  });

  it('rejects check-out when no check-in record exists for employee', async () => {
    prisma.attendanceRecord.findFirst.mockResolvedValue(null);
    await expect(service.checkOut(user, { employeeId: 'emp-1' } as any)).rejects.toThrow(
      'No open attendance record found',
    );
  });

  it('rejects check-out without a required photo', async () => {
    await expect(rawCheckOut(user, {} as any)).rejects.toThrow('Attendance photo is required');
    expect(prisma.attendanceRecord.update).not.toHaveBeenCalled();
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
