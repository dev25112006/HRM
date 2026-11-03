import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { QueryEmployeesDto } from './dto/query-employees.dto';
import { JwtPayload } from '../auth/crypto';

@Injectable()
export class EmployeesService {
  constructor(private readonly prisma: PrismaService) {}

  private getOrgId(user: JwtPayload): string {
    if (!user.orgId) throw new ForbiddenException('No organization context');
    return user.orgId;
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
      const mgr = await client.employeeProfile.findFirst({ where: { id: data.managerId, organizationId: orgId, deletedAt: null } });
      if (!mgr) throw new BadRequestException('Manager not found in organization');
    }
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

  async findOne(user: JwtPayload, id: string) {
    const orgId = this.getOrgId(user);
    const employee = await this.prisma.employeeProfile.findFirst({
      where: { id, organizationId: orgId, deletedAt: null },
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

    const [total, active, onLeave, newJoiners] = await this.prisma.$transaction([
      this.prisma.employeeProfile.count({ where: { organizationId: orgId, deletedAt: null } }),
      this.prisma.employeeProfile.count({ where: { organizationId: orgId, deletedAt: null, employmentStatus: 'ACTIVE' } }),
      this.prisma.employeeProfile.count({ where: { organizationId: orgId, deletedAt: null, employmentStatus: 'LEAVE_WITHOUT_PAY' } }),
      this.prisma.employeeProfile.count({ where: { organizationId: orgId, deletedAt: null, hireDate: { gte: thirtyDaysAgo } } }),
    ]);

    return { total, active, onLeave, newJoiners };
  }

  async create(user: JwtPayload, dto: CreateEmployeeDto) {
    const orgId = this.getOrgId(user);

    return this.prisma.$transaction(async (tx) => {
      await this.validateRelations(tx, orgId, {
        branchId: dto.branchId,
        departmentId: dto.departmentId,
        designationId: dto.designationId,
        managerId: dto.managerId,
      });

      const employeeId = dto.employeeId?.trim() || (await this.generateEmployeeId(orgId, tx));

      const existing = await tx.employeeProfile.findFirst({
        where: { organizationId: orgId, employeeId },
      });
      if (existing) throw new BadRequestException('Employee ID already exists');

      const existingUser = await tx.user.findUnique({ where: { email: dto.workEmail } });
      if (existingUser) throw new BadRequestException('Email already in use');

      const createdUser = await tx.user.create({
        data: {
          email: dto.workEmail,
          firstName: dto.firstName,
          lastName: dto.lastName,
          phone: dto.phone,
        },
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

      return profile;
    });
  }

  private async generateEmployeeId(orgId: string, client: PrismaService | Prisma.TransactionClient = this.prisma): Promise<string> {
    const count = await client.employeeProfile.count({ where: { organizationId: orgId } });
    return `EMP-${String(count + 1).padStart(4, '0')}`;
  }

  async update(user: JwtPayload, id: string, dto: UpdateEmployeeDto) {
    const orgId = this.getOrgId(user);
    return this.prisma.$transaction(async (tx) => {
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

      const userData: { firstName?: string; lastName?: string; email?: string; phone?: string | null } = {};
      if (dto.firstName !== undefined) userData.firstName = dto.firstName;
      if (dto.lastName !== undefined) userData.lastName = dto.lastName;
      if (dto.workEmail !== undefined) userData.email = dto.workEmail;
      if (dto.phone !== undefined) userData.phone = dto.phone;

      if (Object.keys(userData).length > 0) {
        await tx.user.update({ where: { id: existing.userId }, data: userData });
      }

      const effectiveFrom = dto.hireDate ? new Date(dto.hireDate) : new Date();

      let previousRecord: any = null;
      if (historyChanged) {
        previousRecord = await tx.employmentRecord.findFirst({
          where: { employeeProfileId: id, organizationId: orgId, effectiveTo: null },
          orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
        });

        if (previousRecord && effectiveFrom <= previousRecord.effectiveFrom) {
          throw new BadRequestException(
            'Employment history effective date must be later than the previous record effective date',
          );
        }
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
    const existing = await this.prisma.employeeProfile.findFirst({
      where: { id, organizationId: orgId, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Employee not found');

    const statusChanged = dto.status !== existing.employmentStatus;
    const effectiveFrom = new Date();

    const updated = await this.prisma.$transaction(async (tx) => {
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
        const previousRecord = await tx.employmentRecord.findFirst({
          where: { employeeProfileId: id, organizationId: orgId, effectiveTo: null },
          orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
        });

        if (previousRecord && effectiveFrom <= previousRecord.effectiveFrom) {
          throw new BadRequestException(
            'Employment history effective date must be later than the previous record effective date',
          );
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

    return updated;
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

