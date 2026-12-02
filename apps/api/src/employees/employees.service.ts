import { Injectable, NotFoundException, BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { UpdateOwnProfileDto } from './dto/update-own-profile.dto';
import { QueryEmployeesDto } from './dto/query-employees.dto';
import { JwtPayload } from '../auth/crypto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { parseEmployeeFile } from './csv-import';
import { UploadedFile } from '../common/uploaded-file';
import { PlanEntitlementService } from '../services/plan-entitlement.service';
import { randomToken, sha256 } from '../auth/crypto';

@Injectable()
export class EmployeesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly planEntitlements: PlanEntitlementService,
  ) {}

  private getOrgId(user: JwtPayload): string {
    if (!user.orgId) throw new ForbiddenException('No organization context');
    return user.orgId;
  }

  async importCsv(user: JwtPayload, file?: UploadedFile) {
    return this.processImport(user, file, true);
  }

  async previewImport(user: JwtPayload, file?: UploadedFile) {
    return this.processImport(user, file, false);
  }

  private async processImport(user: JwtPayload, file: UploadedFile | undefined, execute: boolean) {
    const rows = parseEmployeeFile(file);
    const orgId = this.getOrgId(user);
    const seenEmails = new Set<string>();
    const seenEmployeeIds = new Set<string>();
    const results: { row: number; email?: string; status: 'valid' | 'created' | 'duplicate' | 'failed'; reason?: string; employeeId?: string; activationPath?: string }[] = [];
    for (let index = 0; index < rows.length; index += 1) {
      const raw = rows[index]!;
      const row = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, value.trim()])) as Record<string, string>;
      row.workEmail = (row.workEmail ?? '').toLowerCase();
      if (row.personalEmail) row.personalEmail = row.personalEmail.toLowerCase();
      const invalidDate = ['hireDate', 'dateOfBirth'].find((key) => row[key] && !this.isCalendarDate(row[key]!));
      if (invalidDate) {
        results.push({ row: index + 2, email: row.workEmail, status: 'failed', reason: `${invalidDate} must use a valid YYYY-MM-DD date` });
        continue;
      }
      if (row.phone) {
        const digits = row.phone.replace(/\D/g, '');
        if (!/^\+?[\d\s().-]+$/.test(row.phone) || digits.length < 7 || digits.length > 15) {
          results.push({ row: index + 2, email: row.workEmail, status: 'failed', reason: 'phone must contain 7 to 15 digits and use a supported phone format' });
          continue;
        }
        row.phone = `${row.phone.startsWith('+') ? '+' : ''}${digits}`;
      }
      const emailKey = row.workEmail?.toLowerCase();
      if (emailKey && seenEmails.has(emailKey)) {
        results.push({ row: index + 2, email: row.workEmail, status: 'duplicate', reason: 'Duplicate work email in this file' });
        continue;
      }
      if (emailKey) seenEmails.add(emailKey);
      if (row.employeeId && seenEmployeeIds.has(row.employeeId)) {
        results.push({ row: index + 2, email: row.workEmail, status: 'duplicate', reason: 'Duplicate employee ID in this file' });
        continue;
      }
      if (row.employeeId) seenEmployeeIds.add(row.employeeId);
      const required = new Set(['firstName', 'lastName', 'workEmail', 'hireDate', 'employmentType']);
      const dtoInput = Object.fromEntries(Object.entries(row).filter(([key, value]) => required.has(key) || value !== ''));
      const dto = plainToInstance(CreateEmployeeDto, dtoInput);
      const validationErrors = await validate(dto, { whitelist: true, forbidNonWhitelisted: true });
      if (validationErrors.length) {
        const messages = validationErrors.flatMap((item) => Object.values(item.constraints ?? {}));
        results.push({ row: index + 2, email: row.workEmail, status: 'failed', reason: messages.join('; ') || 'Invalid row' });
        continue;
      }
      const existingUser = await this.prisma.user.findFirst({ where: { email: { equals: dto.workEmail, mode: 'insensitive' } }, select: { id: true } });
      if (existingUser) {
        results.push({ row: index + 2, email: row.workEmail, status: 'duplicate', reason: 'Work email is already in use' });
        continue;
      }
      if (row.employeeId) {
        const existingEmployee = await this.prisma.employeeProfile.findFirst({ where: { organizationId: orgId, employeeId: row.employeeId }, select: { id: true } });
        if (existingEmployee) {
          results.push({ row: index + 2, email: row.workEmail, status: 'duplicate', reason: 'Employee ID already exists in this organization' });
          continue;
        }
      }
      try {
        await this.validateRelations(this.prisma, orgId, { branchId: dto.branchId, departmentId: dto.departmentId, designationId: dto.designationId, managerId: dto.managerId });
        if (!execute) {
          results.push({ row: index + 2, email: row.workEmail, status: 'valid' });
          continue;
        }
        const created = await this.create(user, dto);
        results.push({ row: index + 2, email: row.workEmail, status: 'created', employeeId: created.employeeId, activationPath: created.invitation.activationPath });
      } catch (error) {
        const cause = error as { response?: { message?: string | string[] }; message?: string };
        const reason = cause.response?.message ?? cause.message ?? 'Import failed';
        const text = Array.isArray(reason) ? reason.join('; ') : reason;
        results.push({ row: index + 2, email: row.workEmail, status: /already in use|already exists/i.test(text) ? 'duplicate' : 'failed', reason: text });
      }
    }
    const created = results.filter((row) => row.status === 'created').length;
    const duplicate = results.filter((row) => row.status === 'duplicate').length;
    const failed = results.filter((row) => row.status === 'failed').length;
    if (execute) await this.prisma.auditLog.create({ data: { userId: user.sub, organizationId: orgId, action: 'employee.csv_import', entityType: 'EmployeeImport', entityId: 'batch', newValues: { rows: rows.length, created, duplicate, failed } } });
    return { total: rows.length, valid: results.filter((row) => row.status === 'valid').length, created, duplicate, failed, preview: !execute, invitations: execute ? 'manual_links_included' : undefined, results };
  }

  private isCalendarDate(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [year, month, day] = value.split('-').map(Number) as [number, number, number];
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  }

  private async validateRelations(
    client: PrismaService | Prisma.TransactionClient,
    orgId: string,
    data: {
      branchId?: string | null;
      departmentId?: string | null;
      designationId?: string | null;
      managerId?: string | null;
    },
    currentEmployeeId?: string,
  ) {
    if (data.branchId) {
      const branch = await client.branch.findFirst({ where: { id: data.branchId, organizationId: orgId, deletedAt: null } });
      if (!branch) throw new BadRequestException('Branch not found in organization');
    }
    if (data.departmentId) {
      const dept = await client.department.findFirst({ where: { id: data.departmentId, organizationId: orgId, deletedAt: null } });
      if (!dept) throw new BadRequestException('Department not found in organization');
    }
    if (data.designationId) {
      const des = await client.designation.findFirst({ where: { id: data.designationId, organizationId: orgId, deletedAt: null } });
      if (!des) throw new BadRequestException('Designation not found in organization');
    }
    if (data.managerId) {
      if (currentEmployeeId && data.managerId === currentEmployeeId) {
        throw new BadRequestException('Employee cannot be their own manager');
      }
      const mgr = await client.employeeProfile.findFirst({ where: { id: data.managerId, organizationId: orgId, deletedAt: null, employmentStatus: 'ACTIVE' } });
      if (!mgr) throw new BadRequestException('Active reporting manager not found in organization');
    }
  }

  private async lockEmployeeForHistoryChange(
    tx: Prisma.TransactionClient,
    orgId: string,
    employeeId: string,
  ) {
    const employees = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id"
      FROM "EmployeeProfile"
      WHERE "id" = ${employeeId}
        AND "organizationId" = ${orgId}
        AND "deletedAt" IS NULL
      FOR UPDATE
    `;
    if (employees.length === 0) throw new NotFoundException('Employee not found');
  }

  private async getNextHistoryEffectiveFrom(
    tx: Prisma.TransactionClient,
    previousRecord: { effectiveFrom: Date } | null,
  ): Promise<Date> {
    const [databaseClock] = await tx.$queryRaw<{ now: Date }[]>`
      SELECT clock_timestamp() AS "now"
    `;
    const now = databaseClock?.now;
    if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
      throw new Error('Unable to determine employment history effective date');
    }

    if (!previousRecord) return now;
    const previousEffectiveFrom = previousRecord.effectiveFrom.getTime();
    const currentTime = now.getTime();
    if (previousEffectiveFrom > currentTime) {
      throw new ConflictException(
        'Cannot record an employment change because the current employment history is future-dated',
      );
    }

    // EmploymentRecord timestamps have millisecond precision in PostgreSQL.
    return new Date(Math.max(currentTime, previousEffectiveFrom + 1));
  }

  async findAll(user: JwtPayload, query: QueryEmployeesDto) {
    const orgId = this.getOrgId(user);
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const skip = (page - 1) * pageSize;

    const where: Prisma.EmployeeProfileWhereInput = {
      organizationId: orgId,
      deletedAt: null,
    };

    if (user.role === 'employee') where.userId = user.sub;
    if (query.status) where.employmentStatus = query.status;
    if (query.departmentId) where.departmentId = query.departmentId;
    if (query.branchId) where.branchId = query.branchId;

    if (query.search) {
      const s = query.search.trim();
      where.OR = [
        { employeeId: { contains: s, mode: 'insensitive' } },
        { user: { firstName: { contains: s, mode: 'insensitive' } } },
        { user: { lastName: { contains: s, mode: 'insensitive' } } },
        { user: { email: { contains: s, mode: 'insensitive' } } },
        { department: { name: { contains: s, mode: 'insensitive' } } },
      ];
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.employeeProfile.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, firstName: true, lastName: true, email: true, phone: true, avatarUrl: true } },
          department: { select: { id: true, name: true } },
          designation: { select: { id: true, name: true } },
          branch: { select: { id: true, name: true } },
          manager: { select: { id: true, employeeId: true, user: { select: { firstName: true, lastName: true } } } },
        },
      }),
      this.prisma.employeeProfile.count({ where }),
    ]);

    return {
      data: items,
      meta: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    };
  }

  async findMe(user: JwtPayload) {
    const orgId = this.getOrgId(user);
    const employee = await this.prisma.employeeProfile.findFirst({
      where: { userId: user.sub, organizationId: orgId, deletedAt: null },
      select: {
        id: true, employeeId: true, hireDate: true, employmentType: true,
        employmentStatus: true, dateOfBirth: true, gender: true, nationality: true,
        department: { select: { id: true, name: true } },
        designation: { select: { id: true, name: true } },
        branch: { select: { id: true, name: true, city: true } },
        manager: { select: { employeeId: true, user: { select: { firstName: true, lastName: true } } } },
        user: { select: { id: true, firstName: true, lastName: true, email: true, phone: true, avatarUrl: true } },
      },
    });
    if (!employee) throw new NotFoundException('Your employee profile was not found');
    return employee;
  }

  async updateMe(user: JwtPayload, dto: UpdateOwnProfileDto) {
    const orgId = this.getOrgId(user);
    await this.prisma.$transaction(async (tx) => {
      const employee = await tx.employeeProfile.findFirst({
        where: { userId: user.sub, organizationId: orgId, deletedAt: null },
        select: { id: true, userId: true, dateOfBirth: true, gender: true, nationality: true },
      });
      if (!employee) throw new NotFoundException('Your employee profile was not found');
      const userData: Prisma.UserUpdateInput = {
        firstName: dto.firstName,
        lastName: dto.lastName,
        phone: dto.phone,
        avatarUrl: dto.profilePhoto,
      };
      if (dto.firstName !== undefined || dto.lastName !== undefined || dto.phone !== undefined || dto.profilePhoto !== undefined) {
        await tx.user.update({ where: { id: employee.userId }, data: userData });
      }
      const profileData: Prisma.EmployeeProfileUpdateInput = {
        dateOfBirth: dto.dateOfBirth === undefined ? undefined : dto.dateOfBirth === null ? null : new Date(dto.dateOfBirth),
        gender: dto.gender,
        nationality: dto.nationality,
      };
      if (dto.dateOfBirth !== undefined || dto.gender !== undefined || dto.nationality !== undefined) {
        await tx.employeeProfile.update({ where: { id: employee.id }, data: profileData });
      }
      await tx.auditLog.create({ data: { userId: user.sub, organizationId: orgId, action: 'employee.self_profile.update', entityType: 'EmployeeProfile', entityId: employee.id, newValues: { changedFields: Object.keys(dto) } } });
    });
    return this.findMe(user);
  }

  async findOne(user: JwtPayload, id: string) {
    const orgId = this.getOrgId(user);
    const employee = await this.prisma.employeeProfile.findFirst({
      where: {
        id,
        organizationId: orgId,
        deletedAt: null,
        ...(user.role === 'employee' ? { userId: user.sub } : {}),
      },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true, phone: true, avatarUrl: true } },
        department: { select: { id: true, name: true } },
        designation: { select: { id: true, name: true } },
        branch: { select: { id: true, name: true } },
        manager: { select: { id: true, employeeId: true, user: { select: { firstName: true, lastName: true } } } },
      },
    });
    if (!employee) throw new NotFoundException('Employee not found');
    return employee;
  }

  async getStats(user: JwtPayload) {
    const orgId = this.getOrgId(user);
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const employeeScope =
      user.role === 'employee' ? { userId: user.sub } : {};

    const [total, active, onLeave, newJoiners] = await this.prisma.$transaction([
      this.prisma.employeeProfile.count({ where: { organizationId: orgId, deletedAt: null, ...employeeScope } }),
      this.prisma.employeeProfile.count({ where: { organizationId: orgId, deletedAt: null, employmentStatus: 'ACTIVE', ...employeeScope } }),
      this.prisma.employeeProfile.count({ where: { organizationId: orgId, deletedAt: null, employmentStatus: 'LEAVE_WITHOUT_PAY', ...employeeScope } }),
      this.prisma.employeeProfile.count({ where: { organizationId: orgId, deletedAt: null, hireDate: { gte: thirtyDaysAgo }, ...employeeScope } }),
    ]);

    return { total, active, onLeave, newJoiners };
  }

  async create(user: JwtPayload, dto: CreateEmployeeDto) {
    const orgId = this.getOrgId(user);
    const email = dto.workEmail.trim().toLowerCase();

    try {
      return await this.prisma.$transaction(async (tx) => {
      // Serialize employee creation per organization so concurrent requests
      // cannot both pass a quota check at the same time.
      await tx.$queryRaw`SELECT "id" FROM "Organization" WHERE "id" = ${orgId} FOR UPDATE`;
      const currentRegisteredUsers = await this.planEntitlements.countBillableUsers(tx, orgId);
      await this.planEntitlements.enforceRegisteredUserLimit(tx, orgId, currentRegisteredUsers + 1);
      const currentEmployees = await this.planEntitlements.countBillableEmployees(tx, orgId);
      await this.planEntitlements.enforceEmployeeLimit(tx, orgId, currentEmployees + 1);
      await this.validateRelations(tx, orgId, {
        branchId: dto.branchId,
        departmentId: dto.departmentId,
        designationId: dto.designationId,
        managerId: dto.managerId,
      });

      // Preserve explicitly supplied employee IDs (for imports and admin entry).
      // The organization row lock keeps the uniqueness check and insert atomic.
      const employeeId = dto.employeeId?.trim() || await this.generateEmployeeId(orgId, tx);

      const existing = await tx.employeeProfile.findFirst({
        where: { organizationId: orgId, employeeId },
      });
      if (existing) throw new BadRequestException('Employee ID already exists');

      const existingUser = await tx.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } }, select: { id: true } });
      if (existingUser) throw new BadRequestException('Email already in use');

      const employeeRole = await tx.role.findFirst({ where: { organizationId: orgId, key: 'employee', scope: 'ORGANIZATION' } });
      if (!employeeRole) throw new ConflictException('The employee role is not configured for this organization');
      const rawActivationToken = randomToken();

      const createdUser = await tx.user.create({
        data: {
          email,
          firstName: dto.firstName,
          lastName: dto.lastName,
          phone: dto.phone,
          isActive: false,
          emailVerified: false,
        },
      });

      await tx.organizationMembership.create({
        data: { userId: createdUser.id, organizationId: orgId, roleId: employeeRole.id, isActive: true, invitedById: user.sub, invitedAt: new Date() },
      });
      const invitation = await tx.organizationInvitation.create({
        data: { organizationId: orgId, email, roleId: employeeRole.id, tokenHash: sha256(rawActivationToken), expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), invitedById: user.sub, status: 'PENDING' },
        select: { id: true, expiresAt: true },
      });

      const profile = await tx.employeeProfile.create({
        data: {
          userId: createdUser.id,
          organizationId: orgId,
          employeeId,
          branchId: dto.branchId,
          departmentId: dto.departmentId,
          designationId: dto.designationId,
          hireDate: new Date(dto.hireDate),
          employmentType: dto.employmentType,
          employmentStatus: dto.employmentStatus ?? 'ACTIVE',
          managerId: dto.managerId,
          dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : null,
          gender: dto.gender,
          nationality: dto.nationality,
        },
        include: {
          user: { select: { id: true, firstName: true, lastName: true, email: true, phone: true, avatarUrl: true } },
          department: { select: { id: true, name: true } },
          designation: { select: { id: true, name: true } },
          branch: { select: { id: true, name: true } },
        },
      });

      await tx.employmentRecord.create({
        data: {
          employeeProfileId: profile.id,
          organizationId: orgId,
          effectiveFrom: new Date(dto.hireDate),
          departmentId: dto.departmentId,
          branchId: dto.branchId,
          designationId: dto.designationId,
          employmentType: dto.employmentType,
          employmentStatus: dto.employmentStatus ?? 'ACTIVE',
          changedById: user.sub,
          reason: 'Initial hire',
        },
      });

      await tx.auditLog.create({ data: { userId: user.sub, organizationId: orgId, action: 'employee.create', entityType: 'EmployeeProfile', entityId: profile.id, newValues: { employeeId, email, status: 'invitation_pending' } } });

        return { ...profile, invitation: { id: invitation.id, status: 'PENDING', expiresAt: invitation.expiresAt, activationPath: `/activate#token=${encodeURIComponent(rawActivationToken)}`, delivery: 'MANUAL_LINK' } };
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const target = Array.isArray(error.meta?.target) ? error.meta.target.join(',') : String(error.meta?.target ?? '');
        if (/email/i.test(target)) throw new ConflictException('Email already in use');
        if (/employeeId/i.test(target)) throw new ConflictException('Employee ID already exists');
        throw new ConflictException('Employee record conflicts with an existing value');
      }
      throw error;
    }
  }

  private async generateEmployeeId(orgId: string, client: PrismaService | Prisma.TransactionClient = this.prisma): Promise<string> {
    const count = await client.employeeProfile.count({ where: { organizationId: orgId } });
    let sequence = count + 1;
    while (true) {
      const candidate = `EMP-${String(sequence).padStart(4, '0')}`;
      const existing = await client.employeeProfile.findFirst({ where: { organizationId: orgId, employeeId: candidate }, select: { id: true } });
      if (!existing) return candidate;
      sequence += 1;
    }
  }

  async update(user: JwtPayload, id: string, dto: UpdateEmployeeDto) {
    const orgId = this.getOrgId(user);
    return this.prisma.$transaction(async (tx) => {
      await this.lockEmployeeForHistoryChange(tx, orgId, id);
      const existing = await tx.employeeProfile.findFirst({
        where: { id, organizationId: orgId, deletedAt: null },
        include: { user: true },
      });
      if (!existing) throw new NotFoundException('Employee not found');

      await this.validateRelations(tx, orgId, {
        branchId: dto.branchId,
        departmentId: dto.departmentId,
        designationId: dto.designationId,
        managerId: dto.managerId,
      }, id);

      if (dto.workEmail !== undefined) {
        const existingUser = await tx.user.findFirst({
          where: { email: dto.workEmail, NOT: { id: existing.userId } },
        });
        if (existingUser) throw new BadRequestException('Email already in use');
      }

      const historyChanged =
        (dto.departmentId !== undefined && dto.departmentId !== existing.departmentId) ||
        (dto.branchId !== undefined && dto.branchId !== existing.branchId) ||
        (dto.designationId !== undefined && dto.designationId !== existing.designationId) ||
        (dto.employmentType !== undefined && dto.employmentType !== existing.employmentType) ||
        (dto.employmentStatus !== undefined && dto.employmentStatus !== existing.employmentStatus);

      let previousRecord: { id: string; effectiveFrom: Date } | null = null;
      let effectiveFrom: Date | undefined;
      if (historyChanged) {
        previousRecord = await tx.employmentRecord.findFirst({
          where: { employeeProfileId: id, organizationId: orgId, effectiveTo: null },
          orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
          select: { id: true, effectiveFrom: true },
        });
        effectiveFrom = await this.getNextHistoryEffectiveFrom(tx, previousRecord);
      }

      const userData: { firstName?: string; lastName?: string; email?: string; phone?: string | null } = {};
      if (dto.firstName !== undefined) userData.firstName = dto.firstName;
      if (dto.lastName !== undefined) userData.lastName = dto.lastName;
      if (dto.workEmail !== undefined) userData.email = dto.workEmail;
      if (dto.phone !== undefined) userData.phone = dto.phone;

      if (Object.keys(userData).length > 0) {
        const membershipCount = await tx.organizationMembership.count({
          where: { userId: existing.userId },
        });
        if (membershipCount > 1) {
          throw new ForbiddenException('Cannot update shared account identity from an organization profile');
        }
        await tx.user.update({ where: { id: existing.userId }, data: userData });
      }

      const profile = await tx.employeeProfile.update({
        where: { id },
        data: {
          branchId: dto.branchId === undefined ? undefined : dto.branchId,
          departmentId: dto.departmentId === undefined ? undefined : dto.departmentId,
          designationId: dto.designationId === undefined ? undefined : dto.designationId,
          hireDate: dto.hireDate ? new Date(dto.hireDate) : undefined,
          employmentType: dto.employmentType,
          employmentStatus: dto.employmentStatus,
          managerId: dto.managerId === undefined ? undefined : dto.managerId,
          dateOfBirth: dto.dateOfBirth === undefined ? undefined : (dto.dateOfBirth ? new Date(dto.dateOfBirth) : null),
          gender: dto.gender === undefined ? undefined : dto.gender,
          nationality: dto.nationality === undefined ? undefined : dto.nationality,
        },
        include: {
          user: { select: { id: true, firstName: true, lastName: true, email: true, phone: true, avatarUrl: true } },
          department: { select: { id: true, name: true } },
          designation: { select: { id: true, name: true } },
          branch: { select: { id: true, name: true } },
          manager: { select: { id: true, employeeId: true, user: { select: { firstName: true, lastName: true } } } },
        },
      });

      if (historyChanged) {
        if (!effectiveFrom) {
          throw new Error('Employment history effective date was not generated');
        }
        if (previousRecord) {
          await tx.employmentRecord.update({
            where: { id: previousRecord.id },
            data: { effectiveTo: effectiveFrom },
          });
        }

        await tx.employmentRecord.create({
          data: {
            employeeProfileId: profile.id,
            organizationId: orgId,
            effectiveFrom,
            departmentId: dto.departmentId === undefined ? existing.departmentId : dto.departmentId,
            branchId: dto.branchId === undefined ? existing.branchId : dto.branchId,
            designationId: dto.designationId === undefined ? existing.designationId : dto.designationId,
            employmentType: dto.employmentType ?? existing.employmentType,
            employmentStatus: dto.employmentStatus ?? existing.employmentStatus,
            changedById: user.sub,
            reason: 'Profile update',
          },
        });
      }

      return profile;
    });
  }

  async updateStatus(user: JwtPayload, id: string, dto: UpdateStatusDto) {
    const orgId = this.getOrgId(user);
    return this.prisma.$transaction(async (tx) => {
      await this.lockEmployeeForHistoryChange(tx, orgId, id);
      const existing = await tx.employeeProfile.findFirst({
        where: { id, organizationId: orgId, deletedAt: null },
      });
      if (!existing) throw new NotFoundException('Employee not found');

      const statusChanged = dto.status !== existing.employmentStatus;
      let previousRecord: { id: string; effectiveFrom: Date } | null = null;
      let effectiveFrom: Date | undefined;
      if (statusChanged) {
        previousRecord = await tx.employmentRecord.findFirst({
          where: { employeeProfileId: id, organizationId: orgId, effectiveTo: null },
          orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
          select: { id: true, effectiveFrom: true },
        });
        effectiveFrom = await this.getNextHistoryEffectiveFrom(tx, previousRecord);
      }

      const profile = await tx.employeeProfile.update({
        where: { id },
        data: { employmentStatus: dto.status },
        include: {
          user: { select: { id: true, firstName: true, lastName: true, email: true, phone: true, avatarUrl: true } },
          department: { select: { id: true, name: true } },
          designation: { select: { id: true, name: true } },
          branch: { select: { id: true, name: true } },
        },
      });

      if (statusChanged) {
        if (!effectiveFrom) {
          throw new Error('Employment history effective date was not generated');
        }
        if (previousRecord) {
          await tx.employmentRecord.update({
            where: { id: previousRecord.id },
            data: { effectiveTo: effectiveFrom },
          });
        }

        await tx.employmentRecord.create({
          data: {
            employeeProfileId: id,
            organizationId: orgId,
            effectiveFrom,
            departmentId: existing.departmentId,
            branchId: existing.branchId,
            designationId: existing.designationId,
            employmentType: existing.employmentType,
            employmentStatus: dto.status,
            changedById: user.sub,
            reason: 'Status change',
          },
        });
      }

      return profile;
    });
  }

  async listDepartments(user: JwtPayload) {
    const orgId = this.getOrgId(user);
    return this.prisma.department.findMany({
      where: { organizationId: orgId, deletedAt: null },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    });
  }

  async listBranches(user: JwtPayload) {
    const orgId = this.getOrgId(user);
    return this.prisma.branch.findMany({
      where: { organizationId: orgId, deletedAt: null },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    });
  }

  async listDesignations(user: JwtPayload) {
    const orgId = this.getOrgId(user);
    return this.prisma.designation.findMany({
      where: { organizationId: orgId, deletedAt: null },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    });
  }
}
