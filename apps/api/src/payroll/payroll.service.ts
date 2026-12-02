import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PayrollPeriodStatus, Prisma } from '@prisma/client';
import { JwtPayload } from '../auth/crypto';
import { PrismaService } from '../prisma/prisma.service';
import {
  AddSalaryStructureComponentDto,
  AssignSalaryStructureDto,
  CreatePayrollPeriodDto,
  CreateSalaryComponentDto,
  CreateSalaryStructureDto,
  PayrollPeriodQueryDto,
} from './dtos';

type Tx = Prisma.TransactionClient;
type PeriodTransition = Exclude<PayrollPeriodStatus, 'DRAFT' | 'CALCULATED'>;

const MONEY_ZERO = new Prisma.Decimal(0);

function dateOnly(value: string): Date {
  return new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
}

function calendarDays(start: Date, end: Date): number {
  return Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1;
}

function roundMoney(value: Prisma.Decimal): Prisma.Decimal {
  return value.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

@Injectable()
export class PayrollService {
  constructor(private readonly prisma: PrismaService) {}

  private getOrgId(user: JwtPayload): string {
    if (!user.orgId) throw new ForbiddenException('No organization context');
    return user.orgId;
  }

  private async audit(
    tx: Tx,
    user: JwtPayload,
    action: string,
    entityType: string,
    entityId: string,
    oldValues?: Prisma.InputJsonValue,
    newValues?: Prisma.InputJsonValue,
  ) {
    await tx.auditLog.create({
      data: {
        userId: user.sub,
        organizationId: user.orgId,
        action,
        entityType,
        entityId,
        oldValues,
        newValues,
      },
    });
  }

  async dashboard(user: JwtPayload) {
    const organizationId = this.getOrgId(user);
    const [periods, employees, latestPeriod] = await Promise.all([
      this.prisma.payrollPeriod.groupBy({
        by: ['status'],
        where: { organizationId },
        _count: { _all: true },
      }),
      this.prisma.employeeProfile.count({
        where: {
          organizationId,
          deletedAt: null,
          employmentStatus: 'ACTIVE',
          salaryAssignments: { some: { effectiveTo: null } },
        },
      }),
      this.prisma.payrollPeriod.findFirst({
        where: { organizationId },
        orderBy: [{ startDate: 'desc' }, { createdAt: 'desc' }],
        select: { id: true, startDate: true, endDate: true, status: true },
      }),
    ]);
    return {
      activeSalaryAssignments: employees,
      periods: Object.fromEntries(periods.map((item) => [item.status, item._count._all])),
      latestPeriod,
    };
  }

  async createSalaryStructure(user: JwtPayload, dto: CreateSalaryStructureDto) {
    const organizationId = this.getOrgId(user);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const structure = await tx.salaryStructure.create({
          data: {
            organizationId,
            name: dto.name.trim(),
            currency: dto.currency,
            monthlyBaseSalary: new Prisma.Decimal(dto.monthlyBaseSalary),
          },
        });
        await this.audit(tx, user, 'payroll.salary-structure.create', 'SalaryStructure', structure.id, undefined, {
          name: structure.name,
          currency: structure.currency,
        });
        return structure;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A salary structure with this name already exists');
      }
      throw error;
    }
  }

  async findSalaryStructures(user: JwtPayload) {
    const organizationId = this.getOrgId(user);
    return this.prisma.salaryStructure.findMany({
      where: { organizationId, isActive: true },
      orderBy: { name: 'asc' },
      include: {
        components: {
          include: { salaryComponent: true },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
  }

  async createSalaryComponent(user: JwtPayload, dto: CreateSalaryComponentDto) {
    const organizationId = this.getOrgId(user);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const component = await tx.salaryComponent.create({
          data: {
            organizationId,
            code: dto.code.trim(),
            name: dto.name.trim(),
            type: dto.type,
            calculation: dto.calculation,
            defaultAmount: new Prisma.Decimal(dto.defaultAmount),
          },
        });
        await this.audit(tx, user, 'payroll.salary-component.create', 'SalaryComponent', component.id, undefined, {
          code: component.code,
          type: component.type,
          calculation: component.calculation,
        });
        return component;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A salary component with this code already exists');
      }
      throw error;
    }
  }

  async findSalaryComponents(user: JwtPayload) {
    const organizationId = this.getOrgId(user);
    return this.prisma.salaryComponent.findMany({
      where: { organizationId, isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  async addSalaryStructureComponent(
    user: JwtPayload,
    salaryStructureId: string,
    dto: AddSalaryStructureComponentDto,
  ) {
    const organizationId = this.getOrgId(user);
    return this.prisma.$transaction(async (tx) => {
      const structure = await tx.salaryStructure.findFirst({
        where: { id: salaryStructureId, organizationId, isActive: true },
        select: { id: true },
      });
      if (!structure) throw new NotFoundException('Salary structure not found');
      const component = await tx.salaryComponent.findFirst({
        where: { id: dto.salaryComponentId, organizationId, isActive: true },
        select: { id: true },
      });
      if (!component) throw new NotFoundException('Salary component not found');
      const item = await tx.salaryStructureComponent.create({
        data: {
          organizationId,
          salaryStructureId,
          salaryComponentId: component.id,
          amount: new Prisma.Decimal(dto.amount),
        },
      });
      await this.audit(tx, user, 'payroll.salary-structure.component.add', 'SalaryStructureComponent', item.id, undefined, {
        salaryStructureId,
        salaryComponentId: component.id,
      });
      return item;
    });
  }

  async assignSalaryStructure(user: JwtPayload, dto: AssignSalaryStructureDto) {
    const organizationId = this.getOrgId(user);
    const effectiveFrom = dateOnly(dto.effectiveFrom);
    const effectiveTo = dto.effectiveTo ? dateOnly(dto.effectiveTo) : null;
    if (effectiveTo && effectiveTo < effectiveFrom) {
      throw new BadRequestException('Salary assignment end date must not precede its start date');
    }
    return this.prisma.$transaction(async (tx) => {
      const lockedEmployees = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id"
        FROM "EmployeeProfile"
        WHERE "id" = ${dto.employeeProfileId}
          AND "organizationId" = ${organizationId}
          AND "deletedAt" IS NULL
        FOR UPDATE
      `;
      if (lockedEmployees.length === 0) throw new NotFoundException('Employee not found');
      const structure = await tx.salaryStructure.findFirst({
        where: { id: dto.salaryStructureId, organizationId, isActive: true },
        select: { id: true },
      });
      if (!structure) throw new NotFoundException('Salary structure not found');
      const overlaps = await tx.employeeSalaryAssignment.findFirst({
        where: {
          organizationId,
          employeeProfileId: dto.employeeProfileId,
          effectiveFrom: { lte: effectiveTo ?? new Date('9999-12-31T00:00:00.000Z') },
          OR: [{ effectiveTo: null }, { effectiveTo: { gte: effectiveFrom } }],
        },
        select: { id: true },
      });
      if (overlaps) throw new ConflictException('Salary assignment dates overlap an existing assignment');
      const assignment = await tx.employeeSalaryAssignment.create({
        data: {
          organizationId,
          employeeProfileId: dto.employeeProfileId,
          salaryStructureId: structure.id,
          effectiveFrom,
          effectiveTo,
        },
      });
      await this.audit(tx, user, 'payroll.salary-assignment.create', 'EmployeeSalaryAssignment', assignment.id, undefined, {
        employeeProfileId: dto.employeeProfileId,
        salaryStructureId: structure.id,
      });
      return assignment;
    });
  }

  async endSalaryAssignment(user: JwtPayload, id: string, effectiveToValue: string) {
    const organizationId = this.getOrgId(user);
    const effectiveTo = dateOnly(effectiveToValue);
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.employeeSalaryAssignment.findFirst({
        where: { id, organizationId },
      });
      if (!existing) throw new NotFoundException('Salary assignment not found');
      if (effectiveTo < existing.effectiveFrom) {
        throw new BadRequestException('Assignment end date must not precede its start date');
      }
      if (existing.effectiveTo && effectiveTo > existing.effectiveTo) {
        throw new ConflictException('An ended salary assignment cannot be extended');
      }
      const nextAssignment = await tx.employeeSalaryAssignment.findFirst({
        where: {
          organizationId,
          employeeProfileId: existing.employeeProfileId,
          effectiveFrom: { gt: existing.effectiveFrom },
        },
        orderBy: { effectiveFrom: 'asc' },
        select: { effectiveFrom: true },
      });
      if (nextAssignment && effectiveTo >= nextAssignment.effectiveFrom) {
        throw new ConflictException('Assignment end date overlaps the next salary assignment');
      }
      const updated = await tx.employeeSalaryAssignment.update({
        where: { id },
        data: { effectiveTo },
      });
      await this.audit(tx, user, 'payroll.salary-assignment.end', 'EmployeeSalaryAssignment', id, undefined, {
        effectiveTo: updated.effectiveTo?.toISOString() ?? null,
      });
      return updated;
    });
  }

  async findSalaryAssignments(user: JwtPayload, employeeProfileId?: string) {
    const organizationId = this.getOrgId(user);
    if (employeeProfileId) {
      const employee = await this.prisma.employeeProfile.findFirst({
        where: { id: employeeProfileId, organizationId, deletedAt: null },
        select: { id: true },
      });
      if (!employee) throw new NotFoundException('Employee not found');
    }
    return this.prisma.employeeSalaryAssignment.findMany({
      where: { organizationId, ...(employeeProfileId ? { employeeProfileId } : {}) },
      orderBy: [{ employeeProfileId: 'asc' }, { effectiveFrom: 'desc' }],
      include: {
        employeeProfile: { select: { id: true, employeeId: true, user: { select: { firstName: true, lastName: true } } } },
        salaryStructure: { select: { id: true, name: true, currency: true, monthlyBaseSalary: true } },
      },
    });
  }

  async createPayrollPeriod(user: JwtPayload, dto: CreatePayrollPeriodDto) {
    const organizationId = this.getOrgId(user);
    const startDate = dateOnly(dto.startDate);
    const endDate = dateOnly(dto.endDate);
    const lastDate = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth() + 1, 0));
    if (
      Number.isNaN(startDate.getTime()) ||
      Number.isNaN(endDate.getTime()) ||
      startDate.getUTCDate() !== 1 ||
      startDate.getUTCFullYear() !== endDate.getUTCFullYear() ||
      startDate.getUTCMonth() !== endDate.getUTCMonth() ||
      endDate.getTime() !== lastDate.getTime()
    ) {
      throw new BadRequestException('Payroll periods must cover one complete calendar month');
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const period = await tx.payrollPeriod.create({
          data: { organizationId, startDate, endDate, createdById: user.sub },
        });
        await this.audit(tx, user, 'payroll.period.create', 'PayrollPeriod', period.id, undefined, {
          status: period.status,
          startDate: period.startDate.toISOString(),
          endDate: period.endDate.toISOString(),
        });
        return period;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A payroll period already exists for these dates');
      }
      throw error;
    }
  }

  async findPayrollPeriods(user: JwtPayload, query: PayrollPeriodQueryDto) {
    const organizationId = this.getOrgId(user);
    return this.prisma.payrollPeriod.findMany({
      where: { organizationId, ...(query.status ? { status: query.status as PayrollPeriodStatus } : {}) },
      orderBy: { startDate: 'desc' },
      include: { _count: { select: { records: true } } },
    });
  }

  async calculatePayrollPeriod(user: JwtPayload, id: string) {
    const organizationId = this.getOrgId(user);
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw<{ id: string }[]>`
        SELECT "id"
        FROM "PayrollPeriod"
        WHERE "id" = ${id} AND "organizationId" = ${organizationId}
        FOR UPDATE
      `;
      const period = await tx.payrollPeriod.findFirst({
        where: { id, organizationId },
        select: { id: true, status: true, startDate: true, endDate: true },
      });
      if (!period) throw new NotFoundException('Payroll period not found');
      if (period.status !== PayrollPeriodStatus.DRAFT && period.status !== PayrollPeriodStatus.CALCULATED) {
        throw new ConflictException('Only draft or calculated payroll periods may be calculated');
      }
      const daysInPeriod = calendarDays(period.startDate, period.endDate);
      const employees = await tx.employeeProfile.findMany({
        where: {
          organizationId,
          deletedAt: null,
          employmentStatus: 'ACTIVE',
        },
        select: { id: true, employeeId: true },
      });

      const records: Prisma.PayrollRecordCreateManyInput[] = [];
      for (const employee of employees) {
        const assignments = await tx.employeeSalaryAssignment.findMany({
          where: {
            organizationId,
            employeeProfileId: employee.id,
            effectiveFrom: { lte: period.endDate },
            OR: [{ effectiveTo: null }, { effectiveTo: { gte: period.startDate } }],
          },
          include: {
            salaryStructure: {
              include: {
                components: {
                  include: { salaryComponent: true },
                },
              },
            },
          },
        });
        if (assignments.length !== 1) {
          throw new ConflictException(`Employee ${employee.employeeId} must have exactly one salary assignment for this period`);
        }
        const assignment = assignments[0]!;
        const attendance = await tx.attendanceRecord.findMany({
          where: {
            organizationId,
            employeeProfileId: employee.id,
            date: { gte: period.startDate, lte: period.endDate },
            status: { in: ['ABSENT', 'HALF_DAY'] },
          },
          select: { date: true, status: true },
        });
        const unpaidLeaves = await tx.leaveApplication.findMany({
          where: {
            organizationId,
            employeeProfileId: employee.id,
            status: 'APPROVED',
            startDate: { lte: period.endDate },
            endDate: { gte: period.startDate },
            leaveType: { paid: false },
          },
          select: { startDate: true, endDate: true, halfDayPeriod: true, daysRequested: true },
        });

        const deductionByDate = new Map<string, number>();
        const setDayDeduction = (date: Date, amount: number) => {
          const key = date.toISOString().slice(0, 10);
          deductionByDate.set(key, Math.max(deductionByDate.get(key) ?? 0, amount));
        };
        for (const leave of unpaidLeaves) {
          const start = new Date(Math.max(leave.startDate.getTime(), period.startDate.getTime()));
          const end = new Date(Math.min(leave.endDate.getTime(), period.endDate.getTime()));
          if (leave.daysRequested.lessThanOrEqualTo(0)) continue;
          if (leave.daysRequested.equals(0.5)) {
            setDayDeduction(start, 0.5);
            continue;
          }
          for (let day = start; day <= end; day = new Date(day.getTime() + 86_400_000)) {
            setDayDeduction(day, 1);
          }
        }
        for (const record of attendance) {
          setDayDeduction(record.date, record.status === 'ABSENT' ? 1 : 0.5);
        }
        const unpaidDaysNumber = Math.min(daysInPeriod, [...deductionByDate.values()].reduce((sum, days) => sum + days, 0));
        const payableRatio = new Prisma.Decimal(daysInPeriod - unpaidDaysNumber).dividedBy(daysInPeriod);
        const structure = assignment.salaryStructure;
        const monthlyBase = new Prisma.Decimal(structure.monthlyBaseSalary);
        const basePay = roundMoney(monthlyBase.mul(payableRatio));
        let grossEarnings = basePay;
        let totalDeductions = MONEY_ZERO;
        const lines: Array<{ code: string; type: string; calculation: string; amount: string }> = [];
        for (const item of structure.components) {
          const component = item.salaryComponent;
          const value = new Prisma.Decimal(item.amount);
          const monthlyAmount = component.calculation === 'FIXED'
            ? value
            : monthlyBase.mul(value).dividedBy(100);
          const amount = roundMoney(monthlyAmount.mul(payableRatio));
          lines.push({
            code: component.code,
            type: component.type,
            calculation: component.calculation,
            amount: amount.toFixed(2),
          });
          if (component.type === 'EARNING') grossEarnings = grossEarnings.plus(amount);
          else totalDeductions = totalDeductions.plus(amount);
        }
        grossEarnings = roundMoney(grossEarnings);
        totalDeductions = roundMoney(totalDeductions);
        const netPay = roundMoney(grossEarnings.minus(totalDeductions));
        if (netPay.isNegative()) {
          throw new BadRequestException(`Configured deductions exceed gross earnings for employee ${employee.employeeId}`);
        }
        records.push({
          organizationId,
          payrollPeriodId: period.id,
          employeeProfileId: employee.id,
          salaryStructureId: structure.id,
          currency: structure.currency,
          monthlyBaseSalary: monthlyBase,
          basePay,
          grossEarnings,
          totalDeductions,
          netPay,
          unpaidDays: new Prisma.Decimal(unpaidDaysNumber).toDecimalPlaces(2),
          calculationDetails: {
            calendarDays: daysInPeriod,
            unpaidDays: unpaidDaysNumber,
            basePay: basePay.toFixed(2),
            components: lines,
            deductionsApplied: 'configured salary-structure components only',
          },
        });
      }
      await tx.payrollRecord.deleteMany({ where: { organizationId, payrollPeriodId: id } });
      if (records.length) await tx.payrollRecord.createMany({ data: records });
      const updated = await tx.payrollPeriod.update({
        where: { id },
        data: { status: PayrollPeriodStatus.CALCULATED },
      });
      await this.audit(tx, user, 'payroll.period.calculate', 'PayrollPeriod', id, {
        status: period.status,
      }, {
        status: updated.status,
        recordCount: records.length,
      });
      return { period: updated, recordCount: records.length };
    });
  }

  async transitionPayrollPeriod(user: JwtPayload, id: string, next: PeriodTransition) {
    const organizationId = this.getOrgId(user);
    const requiredPrevious: Record<PeriodTransition, PayrollPeriodStatus> = {
      REVIEWED: PayrollPeriodStatus.CALCULATED,
      APPROVED: PayrollPeriodStatus.REVIEWED,
      FINALIZED: PayrollPeriodStatus.APPROVED,
    };
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw<{ id: string }[]>`
        SELECT "id"
        FROM "PayrollPeriod"
        WHERE "id" = ${id} AND "organizationId" = ${organizationId}
        FOR UPDATE
      `;
      const existing = await tx.payrollPeriod.findFirst({
        where: { id, organizationId },
        select: { id: true, status: true },
      });
      if (!existing) throw new NotFoundException('Payroll period not found');
      if (existing.status !== requiredPrevious[next]) {
        throw new ConflictException(`Payroll period must be ${requiredPrevious[next]} before it can be ${next}`);
      }
      const timestamp = new Date();
      const updated = await tx.payrollPeriod.update({
        where: { id },
        data: {
          status: next,
          ...(next === 'REVIEWED' ? { reviewedById: user.sub, reviewedAt: timestamp } : {}),
          ...(next === 'APPROVED' ? { approvedById: user.sub, approvedAt: timestamp } : {}),
          ...(next === 'FINALIZED' ? { finalizedById: user.sub, finalizedAt: timestamp } : {}),
        },
      });
      await this.audit(tx, user, `payroll.period.${next.toLowerCase()}`, 'PayrollPeriod', id, {
        status: existing.status,
      }, {
        status: updated.status,
      });
      return updated;
    });
  }

  async findPeriodRecords(user: JwtPayload, periodId: string) {
    const organizationId = this.getOrgId(user);
    const period = await this.prisma.payrollPeriod.findFirst({
      where: { id: periodId, organizationId },
      select: { id: true },
    });
    if (!period) throw new NotFoundException('Payroll period not found');
    return this.prisma.payrollRecord.findMany({
      where: { organizationId, payrollPeriodId: periodId },
      orderBy: { employeeProfile: { employeeId: 'asc' } },
      include: {
        employeeProfile: {
          select: {
            id: true,
            employeeId: true,
            user: { select: { firstName: true, lastName: true, email: true } },
          },
        },
      },
    });
  }

  async findPayrollRecord(user: JwtPayload, id: string) {
    const organizationId = this.getOrgId(user);
    const record = await this.prisma.payrollRecord.findFirst({
      where: { id, organizationId },
      include: {
        payrollPeriod: { select: { id: true, startDate: true, endDate: true, status: true } },
        employeeProfile: {
          select: {
            id: true,
            employeeId: true,
            userId: true,
            user: { select: { firstName: true, lastName: true } },
          },
        },
      },
    });
    if (!record) throw new NotFoundException('Payroll record not found');
    const managerAccess = user.permissions.includes('payroll.view');
    if (record.employeeProfile.userId !== user.sub && !managerAccess) {
      throw new ForbiddenException('You cannot access this payslip');
    }
    if (record.payrollPeriod.status !== PayrollPeriodStatus.FINALIZED && !managerAccess) {
      throw new ForbiddenException('Payslips are available after payroll is finalized');
    }
    if (managerAccess || await this.hasDetailedPayslips(organizationId)) return { ...record, payslipDetailLevel: 'DETAILED' };
    const { calculationDetails: _calculationDetails, ...standard } = record;
    return { ...standard, payslipDetailLevel: 'STANDARD' };
  }

  private async hasDetailedPayslips(organizationId: string): Promise<boolean> {
    const subscription = await this.prisma.tenantSubscription.findUnique({ where: { organizationId }, include: { plan: true } });
    const snapshot = subscription?.entitlements && typeof subscription.entitlements === 'object' && !Array.isArray(subscription.entitlements)
      ? subscription.entitlements as Record<string, unknown>
      : subscription?.plan.entitlements && typeof subscription.plan.entitlements === 'object' && !Array.isArray(subscription.plan.entitlements)
        ? subscription.plan.entitlements as Record<string, unknown> : {};
    return snapshot.detailedPayslips === true;
  }

  async findMyPayrollRecords(user: JwtPayload) {
    const organizationId = this.getOrgId(user);
    const employee = await this.prisma.employeeProfile.findFirst({
      where: { organizationId, userId: user.sub, deletedAt: null },
      select: { id: true },
    });
    if (!employee) throw new NotFoundException('Employee profile not found');
    const [records, detailed] = await Promise.all([this.prisma.payrollRecord.findMany({
      where: {
        organizationId,
        employeeProfileId: employee.id,
        payrollPeriod: { is: { status: PayrollPeriodStatus.FINALIZED } },
      },
      orderBy: { payrollPeriod: { startDate: 'desc' } },
      include: {
        payrollPeriod: { select: { startDate: true, endDate: true, status: true } },
        employeeProfile: { select: { employeeId: true, user: { select: { firstName: true, lastName: true } } } },
      },
    }), this.hasDetailedPayslips(organizationId)]);
    return records.map((record) => {
      if (detailed) return { ...record, payslipDetailLevel: 'DETAILED' };
      const { calculationDetails: _calculationDetails, ...standard } = record;
      return { ...standard, payslipDetailLevel: 'STANDARD' };
    });
  }

  async getPeriodSummary(user: JwtPayload, periodId: string) {
    const organizationId = this.getOrgId(user);
    const period = await this.prisma.payrollPeriod.findFirst({
      where: { id: periodId, organizationId },
      select: { id: true, status: true, startDate: true, endDate: true },
    });
    if (!period) throw new NotFoundException('Payroll period not found');
    const totals = await this.prisma.payrollRecord.groupBy({
      by: ['currency'],
      where: { organizationId, payrollPeriodId: periodId },
      _count: { _all: true },
      _sum: { grossEarnings: true, totalDeductions: true, netPay: true, unpaidDays: true },
    });
    return {
      period,
      employeeCount: totals.reduce((count, item) => count + item._count._all, 0),
      totals: totals.map((item) => ({
        currency: item.currency,
        grossEarnings: item._sum.grossEarnings?.toString() ?? '0.00',
        deductions: item._sum.totalDeductions?.toString() ?? '0.00',
        netPay: item._sum.netPay?.toString() ?? '0.00',
        unpaidDays: item._sum.unpaidDays?.toString() ?? '0.00',
      })),
    };
  }
}
