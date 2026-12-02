import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { AttendanceStatus, Prisma } from '@prisma/client';
import { JwtPayload } from '../auth/crypto';
import { PrismaService } from '../prisma/prisma.service';
import { ReportQueryDto } from './reports.dto';
import { renderCsv, renderPdf, renderXlsx, Table } from '../common/tabular-files';

type Actor = JwtPayload;
type Context = { organizationId: string; roleKey: string; permissions: string[] };
const PERMISSION: Record<string, string> = {
  workforce: 'employees.view', attendance: 'attendance.view', leave: 'leave.view', payroll: 'payroll.view',
  recruitment: 'recruitment.view.dashboard', documents: 'documents.view', vendors: 'vendors.view',
};

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  private range(query: ReportQueryDto) {
    const from = query.from ? new Date(query.from) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const to = query.to ? new Date(query.to) : new Date();
    if (!Number.isFinite(from.getTime()) || !Number.isFinite(to.getTime()) || from > to) throw new BadRequestException('Invalid report date range');
    if (to.getTime() - from.getTime() > 366 * 3 * 24 * 60 * 60 * 1000) throw new BadRequestException('Report date range cannot exceed three years');
    return { from, to };
  }

  private async context(actor: Actor): Promise<Context> {
    if (!actor.orgId) throw new ForbiddenException('Organization context is required');
    const membership = await this.prisma.organizationMembership.findFirst({
      where: { userId: actor.sub, organizationId: actor.orgId, isActive: true, organization: { deletedAt: null } },
      include: { role: { include: { permissions: { include: { permission: true } } } } },
    });
    if (!membership?.role) throw new ForbiddenException('No active organization membership');
    return { organizationId: actor.orgId, roleKey: membership.role.key, permissions: membership.role.permissions.map((entry) => entry.permission.key) };
  }

  private async authorize(actor: Actor, section: string): Promise<Context> {
    const context = await this.context(actor);
    if (context.roleKey === 'employee') throw new ForbiddenException('Management reports are not available to employees');
    const required = PERMISSION[section];
    if (context.roleKey !== 'org_admin' && (!required || !context.permissions.includes(required))) throw new ForbiddenException(`Missing ${required ?? 'report'} permission`);
    return context;
  }

  private employeeWhere(organizationId: string, query: ReportQueryDto): Prisma.EmployeeProfileWhereInput {
    return { organizationId, deletedAt: null, ...(query.departmentId ? { departmentId: query.departmentId } : {}), ...(query.designationId ? { designationId: query.designationId } : {}), ...(query.employmentType ? { employmentType: query.employmentType as Prisma.EnumEmploymentTypeFilter['equals'] } : {}) };
  }

  async overview(actor: Actor, query: ReportQueryDto) {
    const ctx = await this.context(actor);
    if (ctx.roleKey === 'employee') throw new ForbiddenException('Use personal reports');
    if (ctx.roleKey !== 'org_admin' && !ctx.permissions.includes('reports.view')) {
      throw new ForbiddenException('Missing reports.view permission');
    }
    const available = Object.entries(PERMISSION).filter(([, permission]) => ctx.roleKey === 'org_admin' || ctx.permissions.includes(permission)).map(([section]) => section);
    const results = await Promise.all(available.map(async (section) => [section, await this.section(actor, section, query)] as const));
    return { scope: 'organization', organizationId: ctx.organizationId, range: this.range(query), sections: Object.fromEntries(results) };
  }

  private section(actor: Actor, section: string, query: ReportQueryDto) {
    switch (section) {
      case 'workforce': return this.workforce(actor, query);
      case 'attendance': return this.attendance(actor, query);
      case 'leave': return this.leave(actor, query);
      case 'payroll': return this.payroll(actor, query);
      case 'recruitment': return this.recruitment(actor, query);
      case 'documents': return this.documents(actor, query);
      case 'vendors': return this.vendors(actor, query);
      default: throw new BadRequestException('Unknown report section');
    }
  }

  async workforce(actor: Actor, query: ReportQueryDto) {
    const { organizationId } = await this.authorize(actor, 'workforce');
    const { from, to } = this.range(query);
    if (query.status && !['ACTIVE', 'LEAVE_WITHOUT_PAY', 'TERMINATED', 'RESIGNED', 'RETIRED'].includes(query.status)) throw new BadRequestException('Invalid employment status filter');
    const base = { ...this.employeeWhere(organizationId, query), ...(query.status ? { employmentStatus: query.status as Prisma.EnumEmploymentStatusFilter['equals'] } : {}) };
    const [total, active, inactive, joiners, byStatus, byDepartmentIds, byDesignationIds, byType, hireDays, recentJoiners] = await Promise.all([
      this.prisma.employeeProfile.count({ where: base }),
      this.prisma.employeeProfile.count({ where: { ...base, employmentStatus: 'ACTIVE' } }),
      this.prisma.employeeProfile.count({ where: { ...base, employmentStatus: { not: 'ACTIVE' } } }),
      this.prisma.employeeProfile.count({ where: { ...base, hireDate: { gte: from, lte: to } } }),
      this.prisma.employeeProfile.groupBy({ by: ['employmentStatus'], where: base, _count: { _all: true } }),
      this.prisma.employeeProfile.groupBy({ by: ['departmentId'], where: base, _count: { _all: true }, orderBy: { departmentId: 'asc' } }),
      this.prisma.employeeProfile.groupBy({ by: ['designationId'], where: base, _count: { _all: true } }),
      this.prisma.employeeProfile.groupBy({ by: ['employmentType'], where: base, _count: { _all: true } }),
      this.prisma.employeeProfile.groupBy({ by: ['hireDate'], where: { ...base, hireDate: { gte: from, lte: to } }, _count: { _all: true }, orderBy: { hireDate: 'asc' } }),
      this.prisma.employeeProfile.findMany({ where: { ...base, hireDate: { gte: from, lte: to } }, orderBy: [{ hireDate: 'desc' }, { createdAt: 'desc' }], take: 8, select: { employeeId: true, hireDate: true, user: { select: { firstName: true, lastName: true } }, department: { select: { name: true } }, designation: { select: { name: true } } } }),
    ]);
    const departmentIds = byDepartmentIds.flatMap((row) => row.departmentId ? [row.departmentId] : []);
    const designationIds = byDesignationIds.flatMap((row) => row.designationId ? [row.designationId] : []);
    const [departments, designations] = await Promise.all([
      this.prisma.department.findMany({ where: { organizationId, id: { in: departmentIds } }, select: { id: true, name: true } }),
      this.prisma.designation.findMany({ where: { organizationId, id: { in: designationIds } }, select: { id: true, name: true } }),
    ]);
    const monthCounts = new Map<string, number>();
    for (const row of hireDays) { const month = row.hireDate.toISOString().slice(0, 7); monthCounts.set(month, (monthCounts.get(month) ?? 0) + row._count._all); }
    return { total, active, inactive, joiners, recentJoiners, exits: await this.prisma.employmentRecord.count({ where: { organizationId, effectiveTo: { gte: from, lte: to }, employeeProfile: { deletedAt: null, ...(query.departmentId ? { departmentId: query.departmentId } : {}), ...(query.designationId ? { designationId: query.designationId } : {}) } } }), byStatus: byStatus.map((r) => ({ status: r.employmentStatus, count: r._count._all })), byDepartment: byDepartmentIds.map((r) => ({ departmentId: r.departmentId, name: departments.find((d) => d.id === r.departmentId)?.name ?? 'Unassigned', count: r._count._all })), byDesignation: byDesignationIds.map((r) => ({ designationId: r.designationId, name: designations.find((d) => d.id === r.designationId)?.name ?? 'Unassigned', count: r._count._all })), byEmploymentType: byType.map((r) => ({ type: r.employmentType, count: r._count._all })), joinersByMonth: [...monthCounts].map(([month, count]) => ({ month, count })) };
  }

  async attendance(actor: Actor, query: ReportQueryDto) {
    const { organizationId } = await this.authorize(actor, 'attendance'); const { from, to } = this.range(query);
    if (query.status && !Object.values(AttendanceStatus).includes(query.status as AttendanceStatus)) throw new BadRequestException('Invalid attendance status filter');
    const where: Prisma.AttendanceRecordWhereInput = { organizationId, date: { gte: from, lte: to }, ...(query.status ? { status: query.status as AttendanceStatus } : {}), employeeProfile: { deletedAt: null, ...(query.departmentId ? { departmentId: query.departmentId } : {}), ...(query.designationId ? { designationId: query.designationId } : {}) } };
    const [grouped, days, total, departmentRows] = await Promise.all([
      this.prisma.attendanceRecord.groupBy({ by: ['status'], where, _count: { _all: true } }),
      this.prisma.attendanceRecord.groupBy({ by: ['date'], where, _count: { _all: true }, orderBy: { date: 'asc' } }),
      this.prisma.attendanceRecord.count({ where }),
      this.prisma.$queryRaw<Array<{ department: string; count: bigint }>>(Prisma.sql`
        SELECT COALESCE(dep."name", 'Unassigned') AS department, COUNT(*)::bigint AS count
        FROM "AttendanceRecord" ar JOIN "EmployeeProfile" ep ON ep."id" = ar."employeeProfileId" AND ep."organizationId" = ar."organizationId"
        LEFT JOIN "Department" dep ON dep."id" = ep."departmentId" AND dep."organizationId" = ep."organizationId"
        WHERE ar."organizationId" = ${organizationId} AND ar."date" >= ${from} AND ar."date" <= ${to} AND ep."deletedAt" IS NULL
        ${query.departmentId ? Prisma.sql`AND ep."departmentId" = ${query.departmentId}` : Prisma.empty}
        ${query.designationId ? Prisma.sql`AND ep."designationId" = ${query.designationId}` : Prisma.empty}
        ${query.status ? Prisma.sql`AND ar."status"::text = ${query.status}` : Prisma.empty}
        GROUP BY dep."name" ORDER BY department`),
    ]);
    const counts = Object.fromEntries(grouped.map((row) => [row.status, row._count._all]));
    const present = (counts[AttendanceStatus.PRESENT] ?? 0) + (counts[AttendanceStatus.LATE] ?? 0) + (counts[AttendanceStatus.HALF_DAY] ?? 0) + (counts[AttendanceStatus.EARLY_LEAVE] ?? 0);
    const history = await this.prisma.attendanceRecord.findMany({ where, orderBy: { date: 'desc' }, skip: (query.page - 1) * query.limit, take: query.limit, select: { date: true, status: true, lateMinutes: true, checkInAt: true, checkOutAt: true, employeeProfile: { select: { employeeId: true, user: { select: { firstName: true, lastName: true } } } } } });
    return { totalRecords: total, present, absent: counts[AttendanceStatus.ABSENT] ?? 0, late: counts[AttendanceStatus.LATE] ?? 0, earlyDeparture: counts[AttendanceStatus.EARLY_LEAVE] ?? 0, attendancePercent: total ? Math.round((present / total) * 100) : 0, byStatus: grouped.map((r) => ({ status: r.status, count: r._count._all })), byDepartment: departmentRows.map((r) => ({ department: r.department, count: Number(r.count) })), trend: days.map((r) => ({ date: r.date.toISOString().slice(0, 10), count: r._count._all })), history, page: query.page, limit: query.limit };
  }

  async leave(actor: Actor, query: ReportQueryDto) {
    const { organizationId } = await this.authorize(actor, 'leave'); const { from, to } = this.range(query);
    if (query.status && !['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'].includes(query.status)) throw new BadRequestException('Invalid leave status filter');
    const where: Prisma.LeaveApplicationWhereInput = { organizationId, startDate: { gte: from, lte: to }, employeeProfile: { deletedAt: null, ...(query.departmentId ? { departmentId: query.departmentId } : {}), ...(query.designationId ? { designationId: query.designationId } : {}) }, ...(query.status ? { status: query.status as Prisma.EnumLeaveStatusFilter['equals'] } : {}) };
    const [total, byStatus, byType, balances, departmentRows, recentApplications] = await Promise.all([
      this.prisma.leaveApplication.count({ where }),
      this.prisma.leaveApplication.groupBy({ by: ['status'], where, _count: { _all: true }, _sum: { daysRequested: true } }),
      this.prisma.leaveApplication.groupBy({ by: ['leaveTypeId'], where, _count: { _all: true }, _sum: { daysRequested: true } }),
      this.prisma.leaveBalance.aggregate({ where: { organizationId, employeeProfile: { deletedAt: null, ...(query.departmentId ? { departmentId: query.departmentId } : {}) } }, _sum: { availableDays: true, usedDays: true } }),
      this.prisma.$queryRaw<Array<{ department: string; count: bigint; days: Prisma.Decimal }>>(Prisma.sql`
        SELECT COALESCE(dep."name", 'Unassigned') AS department, COUNT(*)::bigint AS count, COALESCE(SUM(la."daysRequested"), 0)::decimal AS days
        FROM "LeaveApplication" la JOIN "EmployeeProfile" ep ON ep."id" = la."employeeProfileId" AND ep."organizationId" = la."organizationId"
        LEFT JOIN "Department" dep ON dep."id" = ep."departmentId" AND dep."organizationId" = ep."organizationId"
        WHERE la."organizationId" = ${organizationId} AND la."startDate" >= ${from} AND la."startDate" <= ${to} AND ep."deletedAt" IS NULL
        ${query.departmentId ? Prisma.sql`AND ep."departmentId" = ${query.departmentId}` : Prisma.empty}
        ${query.designationId ? Prisma.sql`AND ep."designationId" = ${query.designationId}` : Prisma.empty}
        ${query.status ? Prisma.sql`AND la."status"::text = ${query.status}` : Prisma.empty}
        GROUP BY dep."name" ORDER BY department`),
      this.prisma.leaveApplication.findMany({ where, orderBy: { createdAt: 'desc' }, take: 8, select: { status: true, startDate: true, endDate: true, daysRequested: true, createdAt: true, leaveType: { select: { name: true } }, employeeProfile: { select: { employeeId: true, user: { select: { firstName: true, lastName: true } } } } } }),
    ]);
    const types = await this.prisma.leaveType.findMany({ where: { organizationId, id: { in: byType.map((r) => r.leaveTypeId) } }, select: { id: true, name: true } });
    return { total, byStatus: byStatus.map((r) => ({ status: r.status, count: r._count._all, days: r._sum.daysRequested })), byType: byType.map((r) => ({ type: types.find((t) => t.id === r.leaveTypeId)?.name ?? 'Unknown', count: r._count._all, days: r._sum.daysRequested })), byDepartment: departmentRows.map((r) => ({ department: r.department, count: Number(r.count), days: r.days })), recentApplications, balanceSummary: balances._sum };
  }

  async payroll(actor: Actor, query: ReportQueryDto) {
    const { organizationId } = await this.authorize(actor, 'payroll'); const { from, to } = this.range(query);
    if (query.status && !['DRAFT', 'CALCULATED', 'REVIEWED', 'APPROVED', 'FINALIZED'].includes(query.status)) throw new BadRequestException('Invalid payroll status filter');
    const periodFilter: Prisma.PayrollPeriodWhereInput = { organizationId, startDate: { gte: from, lte: to }, ...(query.status ? { status: query.status as Prisma.EnumPayrollPeriodStatusFilter['equals'] } : {}) };
    const recordFilter: Prisma.PayrollRecordWhereInput = { organizationId, payrollPeriod: { startDate: { gte: from, lte: to }, status: 'FINALIZED' }, employeeProfile: { deletedAt: null, ...(query.departmentId ? { departmentId: query.departmentId } : {}), ...(query.designationId ? { designationId: query.designationId } : {}) } };
    const [periods, totals, monthly, departmentTotals] = await Promise.all([
      this.prisma.payrollPeriod.groupBy({ by: ['status'], where: periodFilter, _count: { _all: true } }),
      this.prisma.payrollRecord.aggregate({ where: recordFilter, _sum: { grossEarnings: true, totalDeductions: true, netPay: true }, _count: { _all: true } }),
      this.prisma.payrollRecord.groupBy({ by: ['payrollPeriodId'], where: recordFilter, _sum: { grossEarnings: true, netPay: true }, _count: { _all: true } }),
      this.prisma.$queryRaw<Array<{ department: string; count: bigint; grossEarnings: Prisma.Decimal; deductions: Prisma.Decimal; netPay: Prisma.Decimal }>>(Prisma.sql`
        SELECT COALESCE(dep."name", 'Unassigned') AS department, COUNT(pr."id")::bigint AS count,
          COALESCE(SUM(pr."grossEarnings"), 0)::decimal AS "grossEarnings", COALESCE(SUM(pr."totalDeductions"), 0)::decimal AS deductions,
          COALESCE(SUM(pr."netPay"), 0)::decimal AS "netPay"
        FROM "PayrollRecord" pr JOIN "PayrollPeriod" pp ON pp."id" = pr."payrollPeriodId" AND pp."organizationId" = pr."organizationId"
        JOIN "EmployeeProfile" ep ON ep."id" = pr."employeeProfileId" AND ep."organizationId" = pr."organizationId"
        LEFT JOIN "Department" dep ON dep."id" = ep."departmentId" AND dep."organizationId" = ep."organizationId"
        WHERE pr."organizationId" = ${organizationId} AND ep."deletedAt" IS NULL AND pp."status" = 'FINALIZED'
          AND pp."startDate" >= ${from} AND pp."startDate" <= ${to}
        ${query.departmentId ? Prisma.sql`AND ep."departmentId" = ${query.departmentId}` : Prisma.empty}
        ${query.designationId ? Prisma.sql`AND ep."designationId" = ${query.designationId}` : Prisma.empty}
        GROUP BY dep."name" ORDER BY department`),
    ]);
    const periodRows = await this.prisma.payrollPeriod.findMany({ where: { id: { in: monthly.map((r) => r.payrollPeriodId) } }, select: { id: true, startDate: true } });
    return { totals: { processedRecords: totals._count._all, grossEarnings: totals._sum.grossEarnings, deductions: totals._sum.totalDeductions, netPay: totals._sum.netPay }, byStatus: periods.map((r) => ({ status: r.status, count: r._count._all })), byMonth: monthly.map((r) => ({ month: periodRows.find((p) => p.id === r.payrollPeriodId)?.startDate.toISOString().slice(0, 7) ?? 'Unknown', count: r._count._all, grossEarnings: r._sum.grossEarnings, netPay: r._sum.netPay })), byDepartment: departmentTotals.map((r) => ({ ...r, count: Number(r.count) })), note: 'Only finalized payroll totals are included.' };
  }

  async recruitment(actor: Actor, query: ReportQueryDto) {
    const { organizationId } = await this.authorize(actor, 'recruitment'); const { from, to } = this.range(query);
    const [openJobs, closedJobs, applicants, stages, interviews] = await Promise.all([
      this.prisma.jobOpening.count({ where: { organizationId, isArchived: false, status: { in: ['OPEN', 'ACTIVE', 'PUBLISHED'] }, createdAt: { gte: from, lte: to } } }),
      this.prisma.jobOpening.count({ where: { organizationId, OR: [{ isArchived: true }, { status: { in: ['CLOSED', 'CANCELLED'] } }], createdAt: { gte: from, lte: to } } }),
      this.prisma.jobApplication.count({ where: { organizationId, appliedAt: { gte: from, lte: to } } }),
      this.prisma.jobApplication.groupBy({ by: ['stage'], where: { organizationId, appliedAt: { gte: from, lte: to } }, _count: { _all: true } }),
      this.prisma.interview.count({ where: { organizationId, createdAt: { gte: from, lte: to } } }),
    ]);
    return { openJobs, closedJobs, applicants, interviews, applicationsByStage: stages.map((r) => ({ stage: r.stage, count: r._count._all })) };
  }

  async documents(actor: Actor, query: ReportQueryDto) {
    const { organizationId } = await this.authorize(actor, 'documents');
    const grouped = await this.prisma.$queryRaw<Array<{ status: string; count: bigint }>>(Prisma.sql`
      SELECT v."status"::text AS status, COUNT(*)::bigint AS count
      FROM "EmployeeDocument" d JOIN "EmployeeProfile" ep ON ep."id" = d."employeeProfileId" AND ep."organizationId" = d."organizationId" AND ep."deletedAt" IS NULL
      JOIN "DocumentVersion" v ON v."employeeDocumentId" = d."id" AND v."organizationId" = d."organizationId" AND v."version" = d."currentVersionNumber"
      WHERE d."organizationId" = ${organizationId}
      ${query.departmentId ? Prisma.sql`AND ep."departmentId" = ${query.departmentId}` : Prisma.empty}
      ${query.designationId ? Prisma.sql`AND ep."designationId" = ${query.designationId}` : Prisma.empty}
      ${query.status ? Prisma.sql`AND v."status"::text = ${query.status}` : Prisma.empty}
      GROUP BY v."status"`);
    const byStatus = grouped.map((r) => ({ status: r.status, count: Number(r.count) }));
    const completionRows = await this.prisma.$queryRaw<Array<{ required: bigint; approved: bigint; pending: bigint; rejected: bigint; missing: bigint }>>(Prisma.sql`
      WITH required_items AS (
        SELECT ep."id" AS employee_id, dt."id" AS type_id
        FROM "EmployeeProfile" ep
        JOIN "DocumentRequirement" dr ON dr."organizationId" = ep."organizationId" AND dr."isRequired" = TRUE
          AND (dr."departmentId" IS NULL OR dr."departmentId" = ep."departmentId")
          AND (dr."designationId" IS NULL OR dr."designationId" = ep."designationId")
          AND (dr."employmentType" IS NULL OR dr."employmentType"::text = ep."employmentType"::text)
          AND (dr."onboardingStage" IS NULL OR dr."onboardingStage" = 'onboarding')
        JOIN "DocumentType" dt ON dt."id" = dr."documentTypeId" AND dt."organizationId" = dr."organizationId" AND dt."isActive" = TRUE
        WHERE ep."organizationId" = ${organizationId} AND ep."deletedAt" IS NULL
          ${query.departmentId ? Prisma.sql`AND ep."departmentId" = ${query.departmentId}` : Prisma.empty}
          ${query.designationId ? Prisma.sql`AND ep."designationId" = ${query.designationId}` : Prisma.empty}
      ), current_status AS (
        SELECT r.employee_id, r.type_id, v."status"::text AS status, v."expiryDate" FROM required_items r
        LEFT JOIN "EmployeeDocument" d ON d."organizationId" = ${organizationId} AND d."employeeProfileId" = r.employee_id AND d."documentTypeId" = r.type_id
        LEFT JOIN "DocumentVersion" v ON v."employeeDocumentId" = d."id" AND v."organizationId" = d."organizationId" AND v."version" = d."currentVersionNumber"
      )
      SELECT COUNT(*)::bigint AS required,
        COUNT(*) FILTER (WHERE status = 'APPROVED' AND ("expiryDate" IS NULL OR "expiryDate" >= CURRENT_DATE))::bigint AS approved,
        COUNT(*) FILTER (WHERE status IN ('SUBMITTED', 'UNDER_REVIEW'))::bigint AS pending,
        COUNT(*) FILTER (WHERE status IN ('REJECTED', 'RESUBMISSION_REQUIRED', 'EXPIRED') OR (status = 'APPROVED' AND "expiryDate" < CURRENT_DATE))::bigint AS rejected,
        COUNT(*) FILTER (WHERE status IS NULL)::bigint AS missing
      FROM current_status`);
    const departmentCompletion = await this.prisma.$queryRaw<Array<{ department: string; required: bigint; approved: bigint; incompleteEmployees: bigint }>>(Prisma.sql`
      WITH required_items AS (
        SELECT ep."id" AS employee_id, ep."departmentId" AS department_id, dt."id" AS type_id
        FROM "EmployeeProfile" ep JOIN "DocumentRequirement" dr ON dr."organizationId" = ep."organizationId" AND dr."isRequired" = TRUE
          AND (dr."departmentId" IS NULL OR dr."departmentId" = ep."departmentId") AND (dr."designationId" IS NULL OR dr."designationId" = ep."designationId")
          AND (dr."employmentType" IS NULL OR dr."employmentType"::text = ep."employmentType"::text) AND (dr."onboardingStage" IS NULL OR dr."onboardingStage" = 'onboarding')
        JOIN "DocumentType" dt ON dt."id" = dr."documentTypeId" AND dt."organizationId" = dr."organizationId" AND dt."isActive" = TRUE
        WHERE ep."organizationId" = ${organizationId} AND ep."deletedAt" IS NULL
          ${query.departmentId ? Prisma.sql`AND ep."departmentId" = ${query.departmentId}` : Prisma.empty}
          ${query.designationId ? Prisma.sql`AND ep."designationId" = ${query.designationId}` : Prisma.empty}
      ), current_status AS (
        SELECT r.employee_id, r.department_id, v."status"::text AS status, v."expiryDate" FROM required_items r
        LEFT JOIN "EmployeeDocument" d ON d."organizationId" = ${organizationId} AND d."employeeProfileId" = r.employee_id AND d."documentTypeId" = r.type_id
        LEFT JOIN "DocumentVersion" v ON v."employeeDocumentId" = d."id" AND v."organizationId" = d."organizationId" AND v."version" = d."currentVersionNumber"
      )
      SELECT COALESCE(dep."name", 'Unassigned') AS department, COUNT(*)::bigint AS required,
        COUNT(*) FILTER (WHERE cs.status = 'APPROVED' AND (cs."expiryDate" IS NULL OR cs."expiryDate" >= CURRENT_DATE))::bigint AS approved,
        COUNT(DISTINCT cs.employee_id) FILTER (WHERE cs.status IS DISTINCT FROM 'APPROVED' OR cs."expiryDate" < CURRENT_DATE)::bigint AS "incompleteEmployees"
      FROM current_status cs LEFT JOIN "Department" dep ON dep."id" = cs.department_id AND dep."organizationId" = ${organizationId}
      GROUP BY dep."name" ORDER BY department`);
    const summary = completionRows[0] ?? { required: 0n, approved: 0n, pending: 0n, rejected: 0n, missing: 0n };
    const required = Number(summary.required); const approved = Number(summary.approved);
    return { requiredItems: required, currentVersionsByStatus: byStatus, completion: { hasRequirements: required > 0, required, approved, pending: Number(summary.pending), rejected: Number(summary.rejected), missing: Number(summary.missing), percent: required ? Math.floor((approved / required) * 100) : 0, incompleteEmployees: Number(departmentCompletion.reduce((sum, row) => sum + Number(row.incompleteEmployees), 0)) }, byDepartment: departmentCompletion.map((row) => ({ department: row.department, required: Number(row.required), approved: Number(row.approved), incompleteEmployees: Number(row.incompleteEmployees), percent: Number(row.required) ? Math.floor((Number(row.approved) / Number(row.required)) * 100) : 0 })), contentsExposed: false };
  }

  async vendors(actor: Actor, query: ReportQueryDto) {
    const { organizationId } = await this.authorize(actor, 'vendors');
    if (query.status && !['ACTIVE', 'PENDING', 'ON_HOLD', 'INACTIVE'].includes(query.status)) throw new BadRequestException('Invalid vendor status filter');
    const where: Prisma.VendorWhereInput = { organizationId, archivedAt: null, ...(query.status ? { status: query.status as Prisma.EnumVendorStatusFilter['equals'] } : {}) };
    const [total, byStatus, byCategory] = await Promise.all([
      this.prisma.vendor.count({ where }),
      this.prisma.vendor.groupBy({ by: ['status'], where, _count: { _all: true } }),
      this.prisma.vendor.groupBy({ by: ['category'], where, _count: { _all: true }, orderBy: { category: 'asc' } }),
    ]);
    return { total, byStatus: byStatus.map((r) => ({ status: r.status, count: r._count._all })), byCategory: byCategory.map((r) => ({ category: r.category, count: r._count._all })) };
  }

  async personal(actor: Actor, query: ReportQueryDto) {
    const ctx = await this.context(actor); const { from, to } = this.range(query);
    const profile = await this.prisma.employeeProfile.findFirst({ where: { organizationId: ctx.organizationId, userId: actor.sub, deletedAt: null }, select: { id: true, departmentId: true, designationId: true, employmentType: true } });
    if (!profile) throw new ForbiddenException('Your active employee profile was not found');
    const requirementDimensions: Prisma.DocumentRequirementWhereInput[] = [
      { OR: profile.departmentId ? [{ departmentId: null }, { departmentId: profile.departmentId }] : [{ departmentId: null }] },
      { OR: profile.designationId ? [{ designationId: null }, { designationId: profile.designationId }] : [{ designationId: null }] },
      { OR: [{ employmentType: null }, { employmentType: profile.employmentType }] },
      { OR: [{ onboardingStage: null }, { onboardingStage: 'onboarding' }] },
    ];
    const [attendance, leaveCounts, leaves, balances, docs, payroll] = await Promise.all([
      this.prisma.attendanceRecord.groupBy({ by: ['status'], where: { organizationId: ctx.organizationId, employeeProfileId: profile.id, date: { gte: from, lte: to } }, _count: { _all: true } }),
      this.prisma.leaveApplication.groupBy({ by: ['status'], where: { organizationId: ctx.organizationId, employeeProfileId: profile.id, startDate: { gte: from, lte: to } }, _count: { _all: true } }),
      this.prisma.leaveApplication.findMany({ where: { organizationId: ctx.organizationId, employeeProfileId: profile.id, startDate: { gte: from, lte: to } }, orderBy: { startDate: 'desc' }, skip: ((query.page ?? 1) - 1) * Math.min(query.limit ?? 25, 100), take: Math.min(query.limit ?? 25, 100), select: { startDate: true, endDate: true, status: true, daysRequested: true, leaveType: { select: { name: true } } } }),
      this.prisma.leaveBalance.findMany({ where: { organizationId: ctx.organizationId, employeeProfileId: profile.id, periodStart: { lte: to }, periodEnd: { gte: from } }, select: { availableDays: true, usedDays: true, leaveType: { select: { name: true } } } }),
      this.prisma.employeeDocument.findMany({ where: { organizationId: ctx.organizationId, employeeProfileId: profile.id }, select: { documentTypeId: true, documentType: { select: { name: true } }, currentVersionNumber: true, versions: { orderBy: { version: 'desc' }, take: 1, select: { version: true, status: true, expiryDate: true } } } }),
      ctx.permissions.includes('payroll.view') || ctx.roleKey === 'org_admin' ? this.prisma.payrollRecord.findMany({ where: { organizationId: ctx.organizationId, employeeProfileId: profile.id, payrollPeriod: { startDate: { gte: from, lte: to }, status: 'FINALIZED' } }, orderBy: { payrollPeriod: { startDate: 'desc' } }, skip: ((query.page ?? 1) - 1) * Math.min(query.limit ?? 25, 100), take: Math.min(query.limit ?? 25, 100), select: { currency: true, grossEarnings: true, netPay: true, payrollPeriod: { select: { startDate: true, endDate: true } } } }) : Promise.resolve(null),
    ]);
    const attendanceCounts = Object.fromEntries(attendance.map((r) => [r.status, r._count._all]));
    const requiredTypes = await this.prisma.documentRequirement.findMany({ where: { organizationId: ctx.organizationId, isRequired: true, documentType: { isActive: true }, AND: requirementDimensions }, select: { documentTypeId: true } });
    const requiredTypeIds = new Set(requiredTypes.map((r) => r.documentTypeId));
    const requiredDocs = docs.filter((d) => requiredTypeIds.has(d.documentTypeId));
    const approvedDocs = requiredDocs.filter((d) => d.versions[0]?.status === 'APPROVED' && (!d.versions[0].expiryDate || d.versions[0].expiryDate >= new Date())).length;
    const personalAttendance = await this.prisma.attendanceRecord.findMany({ where: { organizationId: ctx.organizationId, employeeProfileId: profile.id, date: { gte: from, lte: to } }, orderBy: { date: 'desc' }, skip: ((query.page ?? 1) - 1) * Math.min(query.limit ?? 25, 100), take: Math.min(query.limit ?? 25, 100), select: { date: true, status: true, lateMinutes: true, checkInAt: true, checkOutAt: true } });
    const present = (attendanceCounts.PRESENT ?? 0) + (attendanceCounts.LATE ?? 0) + (attendanceCounts.HALF_DAY ?? 0) + (attendanceCounts.EARLY_LEAVE ?? 0);
    return { attendance: { total: attendance.reduce((sum, row) => sum + row._count._all, 0), present, absent: attendanceCounts.ABSENT ?? 0, late: attendanceCounts.LATE ?? 0, percent: attendance.length ? Math.round((present / attendance.reduce((sum, r) => sum + r._count._all, 0)) * 100) : 0, history: personalAttendance }, leave: { byStatus: leaveCounts.map((r) => ({ status: r.status, count: r._count._all })), requests: leaves.map((r) => ({ startDate: r.startDate, endDate: r.endDate, status: r.status, days: r.daysRequested, type: r.leaveType.name })), balances: balances.map((r) => ({ type: r.leaveType.name, availableDays: r.availableDays, usedDays: r.usedDays })) }, documents: { hasRequirements: requiredTypeIds.size > 0, required: requiredTypeIds.size, approved: approvedDocs, percent: requiredTypeIds.size ? Math.floor((approvedDocs / requiredTypeIds.size) * 100) : 0, statuses: [...requiredTypeIds].map((typeId) => { const doc = docs.find((row) => row.documentTypeId === typeId); return { type: doc?.documentType.name ?? 'Required document', status: doc?.versions[0]?.status ?? 'NOT_UPLOADED' }; }) }, payroll: payroll?.map((r) => ({ currency: r.currency, grossEarnings: r.grossEarnings, netPay: r.netPay, period: r.payrollPeriod })) ?? null, range: { from, to } };
  }

  async platform(actor: Actor, query: ReportQueryDto) {
    if (actor.role !== 'platform_admin' || actor.orgId) throw new ForbiddenException('Platform administrator access required');
    const { from, to } = this.range(query);
    if (query.status && !['ACTIVE', 'SUSPENDED', 'CLOSED'].includes(query.status)) throw new BadRequestException('Invalid organization status filter');
    const where: Prisma.OrganizationWhereInput = { deletedAt: null, ...(query.organizationId ? { id: query.organizationId } : {}), ...(query.status ? { status: query.status as Prisma.EnumOrganizationStatusFilter['equals'] } : {}), ...(query.planId ? { tenantSubscription: { planId: query.planId } } : {}) };
    const [organizations, users, employees, orgStatuses, subscriptionPlans, distribution, orgGrowth, organizationsForFilter, platformAttendance, platformLeave, platformRecruitment, platformPayroll] = await Promise.all([
      this.prisma.organization.count({ where }),
      this.prisma.user.count({ where: { memberships: { some: { isActive: true, organization: { is: where } } } } }),
      this.prisma.employeeProfile.count({ where: { organization: { is: where }, deletedAt: null } }),
      this.prisma.organization.groupBy({ by: ['status'], where, _count: { _all: true } }),
      this.prisma.tenantSubscription.groupBy({ by: ['planId', 'status'], where: { organization: { is: where } }, _count: { _all: true } }),
      this.prisma.employeeProfile.groupBy({ by: ['organizationId'], where: { organization: { is: where }, deletedAt: null }, _count: { _all: true }, orderBy: { organizationId: 'asc' }, take: 100 }),
      this.prisma.organization.groupBy({ by: ['createdAt'], where: { ...where, createdAt: { gte: from, lte: to } }, _count: { _all: true }, orderBy: { createdAt: 'asc' } }),
      this.prisma.organization.findMany({ where: { deletedAt: null }, select: { id: true, name: true, status: true }, orderBy: { name: 'asc' }, take: 500 }),
      this.prisma.attendanceRecord.groupBy({ by: ['status'], where: { organization: { is: where }, date: { gte: from, lte: to }, employeeProfile: { deletedAt: null } }, _count: { _all: true } }),
      this.prisma.leaveApplication.groupBy({ by: ['status'], where: { organization: { is: where }, startDate: { gte: from, lte: to }, employeeProfile: { deletedAt: null } }, _count: { _all: true } }),
      this.prisma.jobApplication.groupBy({ by: ['stage'], where: { organization: { is: where }, appliedAt: { gte: from, lte: to } }, _count: { _all: true } }),
      this.prisma.payrollPeriod.groupBy({ by: ['status'], where: { organization: { is: where }, startDate: { gte: from, lte: to } }, _count: { _all: true } }),
    ]);
    const orgIds = distribution.map((r) => r.organizationId);
    const planIds = subscriptionPlans.map((r) => r.planId);
    const [orgNames, plans] = await Promise.all([
      this.prisma.organization.findMany({ where: { id: { in: orgIds } }, select: { id: true, name: true } }),
      this.prisma.subscriptionPlan.findMany({ where: { id: { in: planIds } }, select: { id: true, name: true } }),
    ]);
    const monthCounts = new Map<string, number>();
    for (const row of orgGrowth) { const month = row.createdAt.toISOString().slice(0, 7); monthCounts.set(month, (monthCounts.get(month) ?? 0) + row._count._all); }
    return { scope: 'platform', totals: { organizations, registeredUsers: users, employees }, organizationsByStatus: orgStatuses.map((r) => ({ status: r.status, count: r._count._all })), employeeDistribution: distribution.map((r) => ({ organizationId: r.organizationId, organization: orgNames.find((o) => o.id === r.organizationId)?.name ?? 'Organization', count: r._count._all })), organizationsForFilter, organizationGrowth: [...monthCounts].map(([month, count]) => ({ month, count })), subscriptionsByPlan: subscriptionPlans.map((r) => ({ planId: r.planId, plan: plans.find((p) => p.id === r.planId)?.name ?? 'Unknown plan', status: r.status, count: r._count._all })), attendanceByStatus: platformAttendance.map((r) => ({ status: r.status, count: r._count._all })), leaveByStatus: platformLeave.map((r) => ({ status: r.status, count: r._count._all })), recruitmentByStage: platformRecruitment.map((r) => ({ stage: r.stage, count: r._count._all })), payrollPeriodsByStatus: platformPayroll.map((r) => ({ status: r.status, count: r._count._all })), sensitivity: 'Aggregate organization data only; no employee personal, document, or salary records.' };
  }

  async exportReport(actor: Actor, section: string, query: ReportQueryDto, format: 'csv' | 'xlsx' | 'pdf' = 'csv') {
    const allowed = ['overview', 'personal', 'workforce', 'attendance', 'leave', 'payroll', 'recruitment', 'documents', 'vendors', 'platform'];
    if (!allowed.includes(section)) throw new BadRequestException('Unsupported report section');
    const data = section === 'platform' ? await this.platform(actor, query) : section === 'personal' ? await this.personal(actor, query) : section === 'overview' ? await this.overview(actor, query) : await this.section(actor, section, query);
    const generatedAt = new Date();
    let organizationName = 'All organizations';
    if (actor.orgId) {
      const organization = await this.prisma.organization.findFirst({ where: { id: actor.orgId, deletedAt: null }, select: { name: true } });
      organizationName = organization?.name ?? 'Organization';
    } else if (section === 'platform' && query.organizationId) {
      const organization = await this.prisma.organization.findFirst({ where: { id: query.organizationId, deletedAt: null }, select: { name: true } });
      organizationName = organization?.name ?? 'Selected organization';
    }
    const rows: string[][] = [];
    const flatten = (value: unknown, prefix = '') => {
      if (Array.isArray(value)) {
        if (!value.length) rows.push([prefix, '(no records)']);
        else value.forEach((item, index) => flatten(item, `${prefix}[${index + 1}]`));
      } else if (value && typeof value === 'object' && !(value instanceof Date)) {
        for (const [key, child] of Object.entries(value as Record<string, unknown>)) flatten(child, prefix ? `${prefix}.${key}` : key);
      } else rows.push([prefix, value instanceof Date ? value.toISOString() : String(value ?? '')]);
    };
    flatten(data);
    const filters = [query.from && `From: ${query.from}`, query.to && `To: ${query.to}`, query.departmentId && `Department: ${query.departmentId}`, query.designationId && `Designation: ${query.designationId}`, query.employmentType && `Employment type: ${query.employmentType}`, query.status && `Status: ${query.status}`, section === 'platform' && query.organizationId && `Organization ID: ${query.organizationId}`, section === 'platform' && query.planId && `Plan ID: ${query.planId}`].filter(Boolean).join('; ') || 'None';
    const table: Table = {
      headers: ['Report', 'Organization', 'Generated at', 'Selected filters', 'Metric / record', 'Value'],
      rows: rows.length ? rows.map(([metric, value]) => [section, organizationName, generatedAt.toISOString(), filters, metric ?? '', value ?? '']) : [[section, organizationName, generatedAt.toISOString(), filters, 'Result', '(no records)']],
    };
    const base = `${section}-report-${generatedAt.toISOString().slice(0, 10)}`;
    if (format === 'xlsx') return { filename: `${base}.xlsx`, contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', body: renderXlsx(table, 'HRM Report') };
    if (format === 'pdf') return { filename: `${base}.pdf`, contentType: 'application/pdf', body: renderPdf(table, `${section.toUpperCase()} REPORT - ${organizationName} - ${generatedAt.toISOString()}`) };
    return { filename: `${base}.csv`, contentType: 'text/csv; charset=utf-8', body: renderCsv(table) };
  }
}
