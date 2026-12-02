import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JwtPayload } from '../auth/crypto';
import { CheckInDto } from './dto/check-in.dto';
import { CheckOutDto } from './dto/check-out.dto';
import { UpdateAttendanceDto } from './dto/update-attendance.dto';
import { QueryAttendanceDto } from './dto/query-attendance.dto';
import { CreateShiftDto } from './dto/create-shift.dto';
import { UpdateShiftDto } from './dto/update-shift.dto';
import { AssignShiftDto } from './dto/assign-shift.dto';
import { AttendanceStatus, AttendanceSource, Prisma } from '@prisma/client';
import { AttendanceEvidenceStorage } from './attendance-evidence.storage';
import { UploadedFile } from '../common/uploaded-file';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class AttendanceService {
  constructor(private readonly prisma: PrismaService, private readonly evidence: AttendanceEvidenceStorage, private readonly notifications: NotificationsService) {}

  private getOrgId(user: JwtPayload): string {
    if (!user.orgId) throw new ForbiddenException('No organization context');
    return user.orgId;
  }

  async requirements(user: JwtPayload) {
    const orgId = this.getOrgId(user);
    const subscription = await this.prisma.tenantSubscription.findUnique({ where: { organizationId: orgId }, include: { plan: true } });
    if (!subscription) throw new ForbiddenException('An active organization subscription is required for attendance.');
    const snapshot = subscription.entitlements && typeof subscription.entitlements === 'object' && !Array.isArray(subscription.entitlements)
      ? subscription.entitlements as Record<string, unknown>
      : (subscription.plan.entitlements ?? {}) as Record<string, unknown>;
    const attendanceLocationRequired = typeof snapshot.attendanceLocationRequired === 'boolean'
      ? snapshot.attendanceLocationRequired
      : subscription.plan.key === 'enterprise';
    return { requireImage: true, requireLocation: attendanceLocationRequired, planKey: subscription.plan.key };
  }

  private validateEvidence(dto: CheckInDto | CheckOutDto, image: UploadedFile | undefined, requireLocation: boolean) {
    if (!image) throw new BadRequestException('Attendance photo is required. Allow camera access and capture a photo before submitting.');
    const values = [dto.latitude, dto.longitude, dto.accuracy];
    const provided = values.some((value) => value !== undefined) || dto.locationCapturedAt !== undefined;
    if (!requireLocation && provided) throw new ForbiddenException('GPS attendance is available with Enterprise. Location evidence is not accepted on this plan.');
    if (requireLocation && (dto.latitude === undefined || dto.longitude === undefined || dto.accuracy === undefined || !dto.locationCapturedAt))
      throw new BadRequestException('This plan requires a current location. Enable location access and capture your location before submitting.');
    if (provided && (dto.latitude === undefined || dto.longitude === undefined || dto.accuracy === undefined || !dto.locationCapturedAt))
      throw new BadRequestException('Location evidence must include valid coordinates, accuracy, and capture time.');
    if (dto.latitude !== undefined && (!Number.isFinite(dto.latitude) || dto.latitude < -90 || dto.latitude > 90) ||
        dto.longitude !== undefined && (!Number.isFinite(dto.longitude) || dto.longitude < -180 || dto.longitude > 180) ||
        dto.accuracy !== undefined && (!Number.isFinite(dto.accuracy) || dto.accuracy < 0 || dto.accuracy > 100000))
      throw new BadRequestException('Location coordinates are invalid. Capture your location again.');
    const locationAt = dto.locationCapturedAt ? new Date(dto.locationCapturedAt) : undefined;
    if (locationAt && (!Number.isFinite(locationAt.getTime()) || Math.abs(Date.now() - locationAt.getTime()) > 5 * 60 * 1000))
      throw new BadRequestException('Location capture must be current; please capture again.');
  }

  private async resolveEmployee(user: JwtPayload, employeeId?: string, delegatedPermission?: string) {
    const orgId = this.getOrgId(user);
    const employee = await this.prisma.employeeProfile.findFirst({
      where: employeeId
        ? { id: employeeId, organizationId: orgId, deletedAt: null }
        : { userId: user.sub, organizationId: orgId, deletedAt: null },
      include: { user: { select: { id: true, timeZone: true, firstName: true, lastName: true, email: true } } },
    });
    if (!employee) throw new NotFoundException(employeeId ? 'Employee not found' : 'Employee profile not found');
    if (
      employee.userId !== user.sub &&
      (!delegatedPermission || !user.permissions?.includes(delegatedPermission))
    ) {
      throw new ForbiddenException('You cannot access attendance for this employee');
    }
    return { orgId, employee };
  }

  private employeeTimeZone(employee: { user: { timeZone: string } }): string {
    return employee.user.timeZone || 'UTC';
  }

  private toDateOnly(value: Date, timeZone: string): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(value);
  }

  private zonedWallToUtc(date: string, time: string, timeZone: string): Date {
    const wall = new Date(`${date}T${time}:00Z`);
    const utcWall = wall.getTime();
    const tzWall = new Date(wall.toLocaleString('en-US', { timeZone })).getTime();
    const utcReference = new Date(wall.toLocaleString('en-US', { timeZone: 'UTC' })).getTime();
    const offset = tzWall - utcReference;
    return new Date(utcWall - offset);
  }

  private parseTime(value: string): { hour: number; minute: number } {
    const [hour, minute] = value.split(':').map((part) => Number(part));
    return { hour: hour ?? 0, minute: minute ?? 0 };
  }

  private async activeShift(orgId: string, employeeId: string, date: string): Promise<{ id: string; startTime: string; endTime: string; crossesMidnight: boolean; gracePeriodMinutes: number } | null> {
    const assignment = await this.prisma.employeeShiftAssignment.findFirst({
      where: {
        organizationId: orgId,
        employeeProfileId: employeeId,
        effectiveFrom: { lte: new Date(`${date}T00:00:00Z`) },
        OR: [{ effectiveTo: null }, { effectiveTo: { gte: new Date(`${date}T00:00:00Z`) } }],
      },
      include: { shift: true },
      orderBy: { effectiveFrom: 'desc' },
    });
    if (!assignment?.shift?.isActive) return null;
    return assignment.shift;
  }

  private calculateLateMinutes(checkInAt: Date, shift: { startTime: string; gracePeriodMinutes: number } | null, timeZone: string, date: string): number {
    if (!shift) return 0;
    const grace = shift.gracePeriodMinutes || 0;
    const shiftStart = this.zonedWallToUtc(date, shift.startTime, timeZone);
    const allowed = new Date(shiftStart.getTime() + grace * 60 * 1000);
    const diff = checkInAt.getTime() - allowed.getTime();
    return diff > 0 ? Math.round(diff / 60000) : 0;
  }
  async checkIn(user: JwtPayload, dto: CheckInDto, image?: UploadedFile, device?: string) {
    const { orgId, employee } = await this.resolveEmployee(user, dto.employeeId, 'attendance.manage');
    const policy = await this.requirements(user);
    this.validateEvidence(dto, image, policy.requireLocation);
    const timeZone = this.employeeTimeZone(employee);
    const date = dto.date || this.toDateOnly(new Date(), timeZone);
    const existing = await this.prisma.attendanceRecord.findUnique({
      where: { organizationId_employeeProfileId_date: { organizationId: orgId, employeeProfileId: employee.id, date: new Date(`${date}T00:00:00Z`) } },
    });
    if (existing) throw new BadRequestException('Attendance already recorded for this date');

    const shift = await this.activeShift(orgId, employee.id, date);
    const checkInAt = new Date();
    const lateMinutes = this.calculateLateMinutes(checkInAt, shift, timeZone, date);
    const status = lateMinutes > 0 ? AttendanceStatus.LATE : AttendanceStatus.PRESENT;

    const imageRef = image ? await this.evidence.save(image) : undefined;
    try {
    const created = await this.prisma.$transaction(async (tx) => {
    const createdRecord = await tx.attendanceRecord.create({
      data: {
        organizationId: orgId,
        employeeProfileId: employee.id,
        shiftId: shift?.id,
        date: new Date(`${date}T00:00:00Z`),
        checkInAt,
        checkInImageRef: imageRef,
        checkInLatitude: policy.requireLocation ? dto.latitude : undefined,
        checkInLongitude: policy.requireLocation ? dto.longitude : undefined,
        checkInAccuracy: policy.requireLocation ? dto.accuracy : undefined,
        checkInDevice: device?.slice(0, 500),
        status,
        lateMinutes,
        source: dto.source ?? AttendanceSource.SELF_SERVICE,
        notes: dto.notes,
      },
      include: {
        employeeProfile: { include: { user: { select: { firstName: true, lastName: true, email: true } } } },
        shift: { select: { id: true, name: true, startTime: true, endTime: true } },
      },
    });
    await tx.auditLog.create({ data: { userId: user.sub, organizationId: orgId, action: 'attendance.check_in', entityType: 'AttendanceRecord', entityId: createdRecord.id, newValues: { employeeProfileId: employee.id, hasImage: !!imageRef, hasLocation: dto.latitude !== undefined && dto.longitude !== undefined } } });
    return createdRecord;
    });
    if (status === AttendanceStatus.LATE) {
      const recipients = await this.prisma.organizationMembership.findMany({ where: { organizationId: orgId, userId: { not: employee.userId }, isActive: true, accountAccessStatus: 'ACTIVE', role: { OR: [{ key: 'org_admin' }, { key: 'hr_manager', permissions: { some: { permission: { key: 'attendance.view' } } } }] } }, select: { userId: true } });
      await this.notifications.createForRecipients(recipients.map(({ userId }) => ({ organizationId: orgId, recipientUserId: userId, eventKey: `attendance:${created.id}:late`, eventType: 'ATTENDANCE_LATE', title: 'Late attendance alert', message: 'An employee checked in after their scheduled grace period.', relatedEntityType: 'AttendanceRecord', relatedEntityId: created.id })));
    }
    return created;
    } catch (error) { if (imageRef) await this.evidence.remove(imageRef); throw error; }
  }

  async checkOut(user: JwtPayload, dto: CheckOutDto, image?: UploadedFile, device?: string) {
    const { orgId, employee } = await this.resolveEmployee(user, dto.employeeId, 'attendance.manage');
    const policy = await this.requirements(user);
    this.validateEvidence(dto, image, policy.requireLocation);
    const openRecord = await this.prisma.attendanceRecord.findFirst({
      where: { organizationId: orgId, employeeProfileId: employee.id, checkOutAt: null },
      orderBy: { date: 'desc' },
    });
    if (!openRecord || !openRecord.checkInAt) throw new NotFoundException('No open attendance record found');

    const checkOutAt = new Date();
    if (checkOutAt <= openRecord.checkInAt) throw new BadRequestException('Check-out must be after check-in');

    const timeZone = this.employeeTimeZone(employee);
    const shift = openRecord.shiftId
      ? await this.prisma.shift.findFirst({ where: { id: openRecord.shiftId, organizationId: orgId } })
      : await this.activeShift(orgId, employee.id, openRecord.date.toISOString().slice(0, 10));

    let status = openRecord.status;
    if (shift && openRecord.checkInAt) {
      const date = openRecord.date.toISOString().slice(0, 10);
      const shiftEnd = this.zonedWallToUtc(date, shift.endTime, timeZone);
      const actualEnd = shift.crossesMidnight && checkOutAt < shiftEnd ? new Date(shiftEnd.getTime() + 24 * 60 * 60 * 1000) : shiftEnd;
      if (checkOutAt < actualEnd && status !== AttendanceStatus.LATE) status = AttendanceStatus.EARLY_LEAVE;
    }

    const imageRef = image ? await this.evidence.save(image) : undefined;
    try {
    const updated = await this.prisma.$transaction(async (tx) => {
    const updatedRecord = await tx.attendanceRecord.update({
      // Optimistic state guard prevents two simultaneous requests from closing the same punch.
      where: { id: openRecord.id, checkOutAt: null },
      data: { checkOutAt, status, notes: dto.notes ?? openRecord.notes, checkOutImageRef: imageRef, checkOutLatitude: policy.requireLocation ? dto.latitude : undefined, checkOutLongitude: policy.requireLocation ? dto.longitude : undefined, checkOutAccuracy: policy.requireLocation ? dto.accuracy : undefined, checkOutDevice: device?.slice(0, 500) },
      include: {
        employeeProfile: { include: { user: { select: { firstName: true, lastName: true, email: true } } } },
        shift: { select: { id: true, name: true, startTime: true, endTime: true } },
      },
    });
    await tx.auditLog.create({ data: { userId: user.sub, organizationId: orgId, action: 'attendance.check_out', entityType: 'AttendanceRecord', entityId: updatedRecord.id, newValues: { employeeProfileId: employee.id, hasImage: !!imageRef, hasLocation: dto.latitude !== undefined && dto.longitude !== undefined } } });
    return updatedRecord;
    });
    return updated;
    } catch (error) { if (imageRef) await this.evidence.remove(imageRef); throw error; }
  }

  async readEvidence(user: JwtPayload, id: string, punch: 'check-in' | 'check-out') {
    const record = await this.findOne(user, id);
    const imageRef = punch === 'check-in' ? record.checkInImageRef : record.checkOutImageRef;
    if (!imageRef) throw new NotFoundException('Attendance evidence not found');
    return { data: await this.evidence.read(imageRef), contentType: imageRef.endsWith('.png') ? 'image/png' : imageRef.endsWith('.webp') ? 'image/webp' : 'image/jpeg' };
  }

  async findAll(user: JwtPayload, query: QueryAttendanceDto) {
    const orgId = this.getOrgId(user);
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const skip = (page - 1) * pageSize;

    const where: Prisma.AttendanceRecordWhereInput = { organizationId: orgId };
    if (query.employeeId || !user.permissions?.includes('attendance.manage')) {
      const { employee } = await this.resolveEmployee(
        user,
        query.employeeId,
        'attendance.manage',
      );
      where.employeeProfileId = employee.id;
    }
    if (query.status) where.status = query.status;
    if (query.dateFrom || query.dateTo) {
      where.date = {};
      if (query.dateFrom) where.date.gte = new Date(`${query.dateFrom}T00:00:00Z`);
      if (query.dateTo) where.date.lte = new Date(`${query.dateTo}T00:00:00Z`);
    }

    if (query.departmentId || query.search) {
      where.employeeProfile = {};
      if (query.departmentId) where.employeeProfile.departmentId = query.departmentId;
      if (query.search) {
        where.employeeProfile = {
          ...where.employeeProfile,
          OR: [
            { employeeId: { contains: query.search, mode: 'insensitive' } },
            { user: { firstName: { contains: query.search, mode: 'insensitive' } } },
            { user: { lastName: { contains: query.search, mode: 'insensitive' } } },
            { user: { email: { contains: query.search, mode: 'insensitive' } } },
          ],
        } as Prisma.EmployeeProfileWhereInput;
      }
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.attendanceRecord.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        include: {
          employeeProfile: { include: { user: { select: { firstName: true, lastName: true, email: true } }, department: { select: { id: true, name: true } } } },
          shift: { select: { id: true, name: true, startTime: true, endTime: true } },
        },
      }),
      this.prisma.attendanceRecord.count({ where }),
    ]);

    return { data: items, meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) } };
  }

  async findOne(user: JwtPayload, id: string) {
    const orgId = this.getOrgId(user);
    const record = await this.prisma.attendanceRecord.findFirst({
      where: {
        id,
        organizationId: orgId,
        ...(!user.permissions?.includes('attendance.manage')
          ? { employeeProfile: { userId: user.sub } }
          : {}),
      },
      include: {
        employeeProfile: { include: { user: { select: { firstName: true, lastName: true, email: true } }, department: { select: { id: true, name: true } } } },
        shift: { select: { id: true, name: true, startTime: true, endTime: true, crossesMidnight: true, gracePeriodMinutes: true } },
        correctedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });
    if (!record) throw new NotFoundException('Attendance record not found');
    return record;
  }

  async update(user: JwtPayload, id: string, dto: UpdateAttendanceDto) {
    const orgId = this.getOrgId(user);
    const existing = await this.prisma.attendanceRecord.findFirst({ where: { id, organizationId: orgId }, include: { employeeProfile: { include: { user: { select: { timeZone: true } } } } } });
    if (!existing) throw new NotFoundException('Attendance record not found');

    if (dto.checkInAt && dto.checkOutAt && new Date(dto.checkOutAt) <= new Date(dto.checkInAt)) {
      throw new BadRequestException('Check-out must be after check-in');
    }

    const checkInAt = dto.checkInAt ? new Date(dto.checkInAt) : existing.checkInAt;
    const checkOutAt = dto.checkOutAt ? new Date(dto.checkOutAt) : existing.checkOutAt;
    if (checkInAt && checkOutAt && checkOutAt <= checkInAt) throw new BadRequestException('Check-out must be after check-in');

    let lateMinutes = existing.lateMinutes;
    if (dto.checkInAt && existing.shiftId) {
      const employee = existing.employeeProfile;
      const timeZone = employee.user.timeZone || 'UTC';
      const date = existing.date.toISOString().slice(0, 10);
      const shift = await this.prisma.shift.findFirst({ where: { id: existing.shiftId, organizationId: orgId } });
      if (shift) lateMinutes = this.calculateLateMinutes(new Date(dto.checkInAt), shift, timeZone, date);
    }

    const updated = await this.prisma.attendanceRecord.update({
      where: { id },
      data: {
        status: dto.status ?? existing.status,
        checkInAt,
        checkOutAt,
        notes: dto.notes ?? existing.notes,
        lateMinutes,
        correctionReason: dto.reason,
        correctedById: user.sub,
      },
      include: {
        employeeProfile: { include: { user: { select: { firstName: true, lastName: true, email: true } } } },
        shift: { select: { id: true, name: true, startTime: true, endTime: true } },
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: user.sub,
        organizationId: orgId,
        action: 'attendance.correct',
        entityType: 'AttendanceRecord',
        entityId: id,
        oldValues: { status: existing.status, checkInAt: existing.checkInAt, checkOutAt: existing.checkOutAt, notes: existing.notes },
        newValues: { status: updated.status, checkInAt: updated.checkInAt, checkOutAt: updated.checkOutAt, notes: updated.notes, reason: dto.reason },
      },
    });

    return updated;
  }

  async summary(user: JwtPayload, date?: string) {
    const orgId = this.getOrgId(user);
    const canViewOrganization = user.role !== 'employee' && (user.permissions?.some((permission) => ['attendance.view', 'attendance.manage'].includes(permission)) ?? false);
    const employee = canViewOrganization ? undefined : (await this.resolveEmployee(user)).employee;
    const targetDate = date || new Date().toISOString().slice(0, 10);
    const dateValue = new Date(`${targetDate}T00:00:00Z`);
    const where: Prisma.AttendanceRecordWhereInput = {
      organizationId: orgId,
      date: dateValue,
      ...(employee ? { employeeProfileId: employee.id } : {}),
    };
    const [groupedCounts, checkedInCount, totalEmployees] = await Promise.all([
      this.prisma.attendanceRecord.groupBy({ by: ['status'], where, _count: { _all: true } }),
      this.prisma.attendanceRecord.count({ where: { ...where, checkInAt: { not: null } } }),
      employee
        ? Promise.resolve(1)
        : this.prisma.employeeProfile.count({ where: { organizationId: orgId, deletedAt: null } }),
    ]);
    const counts = Object.fromEntries(groupedCounts.map((record) => [record.status, record._count._all]));
    return {
      date: targetDate,
      totalEmployees,
      totalRecords: groupedCounts.reduce((sum, record) => sum + record._count._all, 0),
      present: counts.PRESENT || 0,
      late: counts.LATE || 0,
      absent: counts.ABSENT || 0,
      onLeave: counts.ON_LEAVE || 0,
      halfDay: counts.HALF_DAY || 0,
      earlyLeave: counts.EARLY_LEAVE || 0,
      notCheckedIn: Math.max(0, totalEmployees - checkedInCount),
    };
  }

  async employeeHistory(user: JwtPayload, employeeId: string, query: QueryAttendanceDto) {
    const { orgId, employee } = await this.resolveEmployee(user, employeeId, 'attendance.manage');
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const skip = (page - 1) * pageSize;
    const where: Prisma.AttendanceRecordWhereInput = { organizationId: orgId, employeeProfileId: employee.id };
    if (query.status) where.status = query.status;
    if (query.dateFrom || query.dateTo) {
      where.date = {};
      if (query.dateFrom) where.date.gte = new Date(`${query.dateFrom}T00:00:00Z`);
      if (query.dateTo) where.date.lte = new Date(`${query.dateTo}T00:00:00Z`);
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.attendanceRecord.findMany({ where, skip, take: pageSize, orderBy: { date: 'desc' }, include: { shift: { select: { id: true, name: true, startTime: true, endTime: true } } } }),
      this.prisma.attendanceRecord.count({ where }),
    ]);
    return { data: items, meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) } };
  }

  async listShifts(user: JwtPayload) {
    const orgId = this.getOrgId(user);
    return this.prisma.shift.findMany({ where: { organizationId: orgId }, orderBy: { name: 'asc' } });
  }

  async createShift(user: JwtPayload, dto: CreateShiftDto) {
    const orgId = this.getOrgId(user);
    return this.prisma.shift.create({ data: { organizationId: orgId, name: dto.name, startTime: dto.startTime, endTime: dto.endTime, crossesMidnight: dto.crossesMidnight ?? false, gracePeriodMinutes: dto.gracePeriodMinutes ?? 0, breakMinutes: dto.breakMinutes ?? 0, workdays: dto.workdays ?? [], isActive: dto.isActive ?? true } });
  }

  async updateShift(user: JwtPayload, id: string, dto: UpdateShiftDto) {
    const orgId = this.getOrgId(user);
    const existing = await this.prisma.shift.findFirst({ where: { id, organizationId: orgId } });
    if (!existing) throw new NotFoundException('Shift not found');
    return this.prisma.shift.update({ where: { id }, data: { name: dto.name, startTime: dto.startTime, endTime: dto.endTime, crossesMidnight: dto.crossesMidnight, gracePeriodMinutes: dto.gracePeriodMinutes, breakMinutes: dto.breakMinutes, workdays: dto.workdays, isActive: dto.isActive } });
  }

  async assignShift(user: JwtPayload, dto: AssignShiftDto) {
    const orgId = this.getOrgId(user);
    const employee = await this.prisma.employeeProfile.findFirst({ where: { id: dto.employeeId, organizationId: orgId, deletedAt: null } });
    if (!employee) throw new NotFoundException('Employee not found');
    const shift = await this.prisma.shift.findFirst({ where: { id: dto.shiftId, organizationId: orgId } });
    if (!shift) throw new NotFoundException('Shift not found');
    return this.prisma.employeeShiftAssignment.create({ data: { organizationId: orgId, employeeProfileId: dto.employeeId, shiftId: dto.shiftId, effectiveFrom: new Date(`${dto.effectiveFrom}T00:00:00Z`), effectiveTo: dto.effectiveTo ? new Date(`${dto.effectiveTo}T00:00:00Z`) : null } });
  }
}
