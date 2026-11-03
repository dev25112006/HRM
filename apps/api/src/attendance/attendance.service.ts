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

@Injectable()
export class AttendanceService {
  constructor(private readonly prisma: PrismaService) {}

  private getOrgId(user: JwtPayload): string {
    if (!user.orgId) throw new ForbiddenException('No organization context');
    return user.orgId;
  }

  private async resolveEmployee(user: JwtPayload, employeeId?: string) {
    const orgId = this.getOrgId(user);
    if (employeeId) {
      const employee = await this.prisma.employeeProfile.findFirst({
        where: { id: employeeId, organizationId: orgId, deletedAt: null },
        include: { user: { select: { id: true, timeZone: true, firstName: true, lastName: true, email: true } } },
      });
      if (!employee) throw new NotFoundException('Employee not found');
      return { orgId, employee };
    }
    const employee = await this.prisma.employeeProfile.findFirst({
      where: { userId: user.sub, organizationId: orgId, deletedAt: null },
      include: { user: { select: { id: true, timeZone: true, firstName: true, lastName: true, email: true } } },
    });
    if (!employee) throw new NotFoundException('Employee profile not found');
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
  async checkIn(user: JwtPayload, dto: CheckInDto) {
    const { orgId, employee } = await this.resolveEmployee(user, dto.employeeId);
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

    return this.prisma.attendanceRecord.create({
      data: {
        organizationId: orgId,
        employeeProfileId: employee.id,
        shiftId: shift?.id,
        date: new Date(`${date}T00:00:00Z`),
        checkInAt,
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
  }

  async checkOut(user: JwtPayload, dto: CheckOutDto) {
    const { orgId, employee } = await this.resolveEmployee(user, dto.employeeId);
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

    return this.prisma.attendanceRecord.update({
      where: { id: openRecord.id },
      data: { checkOutAt, status, notes: dto.notes ?? openRecord.notes },
      include: {
        employeeProfile: { include: { user: { select: { firstName: true, lastName: true, email: true } } } },
        shift: { select: { id: true, name: true, startTime: true, endTime: true } },
      },
    });
  }

  async findAll(user: JwtPayload, query: QueryAttendanceDto) {
    const orgId = this.getOrgId(user);
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const skip = (page - 1) * pageSize;

    const where: Prisma.AttendanceRecordWhereInput = { organizationId: orgId };
    if (query.employeeId) where.employeeProfileId = query.employeeId;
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
      where: { id, organizationId: orgId },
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
    const targetDate = date || new Date().toISOString().slice(0, 10);
    const dateValue = new Date(`${targetDate}T00:00:00Z`);
    const records = await this.prisma.attendanceRecord.findMany({ where: { organizationId: orgId, date: dateValue } });
    const totalEmployees = await this.prisma.employeeProfile.count({ where: { organizationId: orgId, deletedAt: null } });
    const counts = records.reduce((acc, record) => {
      acc[record.status] = (acc[record.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    return {
      date: targetDate,
      totalEmployees,
      totalRecords: records.length,
      present: counts.PRESENT || 0,
      late: counts.LATE || 0,
      absent: counts.ABSENT || 0,
      onLeave: counts.ON_LEAVE || 0,
      halfDay: counts.HALF_DAY || 0,
      earlyLeave: counts.EARLY_LEAVE || 0,
      notCheckedIn: Math.max(0, totalEmployees - records.length),
    };
  }

  async employeeHistory(user: JwtPayload, employeeId: string, query: QueryAttendanceDto) {
    const { orgId } = await this.resolveEmployee(user, employeeId);
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const skip = (page - 1) * pageSize;
    const where: Prisma.AttendanceRecordWhereInput = { organizationId: orgId, employeeProfileId: employeeId };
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

