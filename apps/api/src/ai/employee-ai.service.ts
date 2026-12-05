import { BadRequestException, ForbiddenException, Injectable, HttpException, NotFoundException } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { JwtPayload } from '../auth/crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AttendanceService } from '../attendance/attendance.service';
import { LeaveService } from '../leave/leave.service';
import { PayrollService } from '../payroll/payroll.service';
import { EmployeeExperienceService } from '../employee-experience/employee-experience.service';
import { EmployeeAiProviderService, AiContext } from './employee-ai-provider.service';
import { EmployeeAiChatDto } from './employee-ai.dto';

type Action = { kind: 'leave' | 'ticket' | 'asset-return'; payload: Record<string, string> };

@Injectable()
export class EmployeeAiService {
  private readonly requests = new Map<string, number[]>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly attendance: AttendanceService,
    private readonly leave: LeaveService,
    private readonly payroll: PayrollService,
    private readonly experience: EmployeeExperienceService,
    private readonly provider: EmployeeAiProviderService,
  ) {}

  private assertEmployee(user: JwtPayload) {
    if (!['employee', 'hr_manager', 'org_admin'].includes(user.role ?? '') || !user.orgId) throw new ForbiddenException('The AI assistant is available to authorized Enterprise organization users only');
    if (!user.permissions.includes('ai.chat')) throw new ForbiddenException('Missing ai.chat permission');
  }

  private rateLimit(userId: string) {
    const now = Date.now(); const windowStart = now - 60_000;
    const recent = (this.requests.get(userId) ?? []).filter((timestamp) => timestamp > windowStart);
    if (recent.length >= 20) throw new HttpException('AI assistant rate limit exceeded; try again shortly', 429);
    recent.push(now); this.requests.set(userId, recent);
  }

  private secret() {
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 32) throw new Error('JWT_SECRET must be configured with at least 32 characters before signing AI actions.');
    return secret;
  }

  private sign(action: Action, user: JwtPayload) {
    const body = Buffer.from(JSON.stringify({ action, sub: user.sub, orgId: user.orgId })).toString('base64url');
    const signature = createHmac('sha256', this.secret()).update(body).digest('base64url');
    return `${body}.${signature}`;
  }

  private verify(token: string, action: Action, user: JwtPayload) {
    const [body, signature] = token.split('.');
    if (!body || !signature) throw new BadRequestException('Invalid confirmation token');
    const expected = createHmac('sha256', this.secret()).update(body).digest('base64url');
    if (signature.length !== expected.length || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) throw new BadRequestException('Invalid confirmation token');
    let decoded: { action?: Action; sub?: string; orgId?: string | null };
    try { decoded = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as typeof decoded; } catch { throw new BadRequestException('Invalid confirmation token'); }
    if (decoded.sub !== user.sub || decoded.orgId !== user.orgId || JSON.stringify(decoded.action) !== JSON.stringify(action)) throw new BadRequestException('Confirmation does not match this request');
  }

  private async employee(user: JwtPayload) {
    const employee = await this.prisma.employeeProfile.findFirst({ where: { userId: user.sub, organizationId: user.orgId!, deletedAt: null }, select: { id: true, employeeId: true, user: { select: { timeZone: true } } } });
    if (!employee) throw new ForbiddenException('Active employee profile not found');
    return employee;
  }

  private localDate(timeZone: string) { return new Intl.DateTimeFormat('en-CA', { timeZone: timeZone || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
  private dateLabel(value: Date | null) { return value ? value.toISOString() : null; }
  private decimal(value: unknown) { return value && typeof value === 'object' && 'toString' in value ? String(value) : value; }

  private query<T>(db: PrismaService, sql: Prisma.Sql) {
    return db.$queryRaw<T[]>(sql);
  }

  private isManager(user: JwtPayload) { return user.role === 'hr_manager' || user.role === 'org_admin'; }

  private async managerIdentity(user: JwtPayload) {
    const manager = await this.prisma.user.findUnique({ where: { id: user.sub }, select: { timeZone: true } });
    return { user: { timeZone: manager?.timeZone ?? 'UTC' } };
  }

  private async managerTarget(user: JwtPayload, question: string) {
    const orgId = user.orgId!;
    const profiles = await this.query<{ id: string; employeeId: string; firstName: string; lastName: string }>(this.prisma, Prisma.sql`SELECT ep."id", ep."employeeId", u."firstName", u."lastName" FROM "EmployeeProfile" ep JOIN "User" u ON u."id" = ep."userId" WHERE ep."organizationId" = ${orgId} AND ep."deletedAt" IS NULL AND u."isActive" = TRUE`);
    const normalized = question.toLowerCase();
    const matches = profiles.filter((profile) => normalized.includes(profile.employeeId.toLowerCase()) || normalized.includes(`${profile.firstName} ${profile.lastName}`.toLowerCase()));
    const explicitId = /\b[A-Z]{2,}[A-Z0-9-]*\d[A-Z0-9-]*\b/i.test(question);
    if (matches.length > 1) throw new BadRequestException('Please specify an unambiguous employee ID or full name.');
    if (explicitId && matches.length === 0) throw new NotFoundException('No employee in your organization matched that employee ID.');
    return matches[0] ?? null;
  }

  private async managerContext(user: JwtPayload, question: string, category: string, retrievedAt: string): Promise<AiContext> {
    const orgId = user.orgId!;
    const target = await this.managerTarget(user, question);
    const targetFilter = target ? Prisma.sql`AND ep."id" = ${target.id}` : Prisma.empty;
    if (category === 'payroll' && !user.permissions.includes('payroll.view')) throw new ForbiddenException('Payroll information requires payroll.view permission.');
    if (category === 'attendance') {
      const rows = await this.query(this.prisma, Prisma.sql`SELECT ep."employeeId", u."firstName", u."lastName", ar."date", ar."status", ar."lateMinutes", ar."checkInAt", ar."checkOutAt" FROM "AttendanceRecord" ar JOIN "EmployeeProfile" ep ON ep."id" = ar."employeeProfileId" AND ep."organizationId" = ar."organizationId" JOIN "User" u ON u."id" = ep."userId" WHERE ar."organizationId" = ${orgId} ${targetFilter} ORDER BY ar."date" DESC LIMIT 200`);
      return { category, question, retrievedAt, data: rows.map((row: any) => ({ employeeId: row.employeeId, employee: `${row.firstName} ${row.lastName}`, date: row.date, status: row.status, lateMinutes: row.lateMinutes, checkInAt: this.dateLabel(row.checkInAt), checkOutAt: this.dateLabel(row.checkOutAt) })) };
    }
    if (category === 'leave') {
      const rows = await this.query(this.prisma, Prisma.sql`SELECT ep."employeeId", u."firstName", u."lastName", lt."name" AS "leaveType", la."startDate", la."endDate", la."daysRequested", la."status", la."submittedAt" FROM "LeaveApplication" la JOIN "EmployeeProfile" ep ON ep."id" = la."employeeProfileId" AND ep."organizationId" = la."organizationId" JOIN "User" u ON u."id" = ep."userId" JOIN "LeaveType" lt ON lt."id" = la."leaveTypeId" AND lt."organizationId" = la."organizationId" WHERE la."organizationId" = ${orgId} ${targetFilter} ORDER BY la."submittedAt" DESC LIMIT 200`);
      return { category, question, retrievedAt, data: rows.map((row: any) => ({ employeeId: row.employeeId, employee: `${row.firstName} ${row.lastName}`, leaveType: row.leaveType, startDate: row.startDate, endDate: row.endDate, daysRequested: this.decimal(row.daysRequested), status: row.status, submittedAt: row.submittedAt })) };
    }
    if (category === 'payroll') {
      const rows = await this.query(this.prisma, Prisma.sql`SELECT ep."employeeId", u."firstName", u."lastName", pp."startDate", pp."endDate", pr."currency", pr."monthlyBaseSalary", pr."basePay", pr."grossEarnings", pr."totalDeductions", pr."netPay", pr."unpaidDays" FROM "PayrollRecord" pr JOIN "EmployeeProfile" ep ON ep."id" = pr."employeeProfileId" AND ep."organizationId" = pr."organizationId" JOIN "User" u ON u."id" = ep."userId" JOIN "PayrollPeriod" pp ON pp."id" = pr."payrollPeriodId" AND pp."organizationId" = pr."organizationId" WHERE pr."organizationId" = ${orgId} ${targetFilter} ORDER BY pp."startDate" DESC LIMIT 200`);
      return { category, question, retrievedAt, data: rows.map((row: any) => ({ employeeId: row.employeeId, employee: `${row.firstName} ${row.lastName}`, payrollPeriod: { startDate: row.startDate, endDate: row.endDate }, currency: row.currency, monthlyBaseSalary: this.decimal(row.monthlyBaseSalary), basePay: this.decimal(row.basePay), grossEarnings: this.decimal(row.grossEarnings), totalDeductions: this.decimal(row.totalDeductions), netPay: this.decimal(row.netPay), unpaidDays: this.decimal(row.unpaidDays) })) };
    }
    if (category === 'documents') {
      const rows = await this.query(this.prisma, Prisma.sql`SELECT ep."employeeId", u."firstName", u."lastName", dt."name" AS "document", dt."key", dt."isSensitive", ed."currentVersionNumber", ed."updatedAt" FROM "EmployeeDocument" ed JOIN "EmployeeProfile" ep ON ep."id" = ed."employeeProfileId" AND ep."organizationId" = ed."organizationId" JOIN "User" u ON u."id" = ep."userId" JOIN "DocumentType" dt ON dt."id" = ed."documentTypeId" AND dt."organizationId" = ed."organizationId" WHERE ed."organizationId" = ${orgId} ${targetFilter} ORDER BY ed."updatedAt" DESC LIMIT 200`);
      return { category, question, retrievedAt, data: rows.map((row: any) => ({ employeeId: row.employeeId, employee: `${row.firstName} ${row.lastName}`, document: row.document, key: row.key, sensitive: row.isSensitive, uploaded: row.currentVersionNumber > 0, updatedAt: row.updatedAt })) };
    }
    if (category === 'training') {
      const rows = await this.query(this.prisma, Prisma.sql`SELECT ep."employeeId", u."firstName", u."lastName", p."title", e."status", e."startedAt", e."completedAt" FROM "TrainingEnrollment" e JOIN "EmployeeProfile" ep ON ep."id" = e."employeeProfileId" AND ep."organizationId" = e."organizationId" JOIN "User" u ON u."id" = ep."userId" JOIN "TrainingProgram" p ON p."id" = e."programId" AND p."organizationId" = e."organizationId" WHERE e."organizationId" = ${orgId} ${targetFilter} ORDER BY e."updatedAt" DESC LIMIT 200`);
      return { category, question, retrievedAt, data: rows };
    }
    if (category === 'helpdesk') {
      const rows = await this.query(this.prisma, Prisma.sql`SELECT ep."employeeId", u."firstName", u."lastName", t."category", t."subject", t."priority", t."status", t."createdAt", t."updatedAt" FROM "SupportTicket" t JOIN "EmployeeProfile" ep ON ep."id" = t."employeeProfileId" AND ep."organizationId" = t."organizationId" JOIN "User" u ON u."id" = ep."userId" WHERE t."organizationId" = ${orgId} ${targetFilter} ORDER BY t."updatedAt" DESC LIMIT 200`);
      return { category, question, retrievedAt, data: rows };
    }
    if (category === 'assets') {
      const rows = await this.query(this.prisma, Prisma.sql`SELECT ep."employeeId", u."firstName", u."lastName", a."name", a."tagNumber", a."status", a."condition", aa."assignedAt", aa."returnedAt", aa."status" AS "assignmentStatus" FROM "HrAssetAssignment" aa JOIN "HrAsset" a ON a."id" = aa."assetId" AND a."organizationId" = aa."organizationId" JOIN "EmployeeProfile" ep ON ep."id" = aa."employeeProfileId" AND ep."organizationId" = aa."organizationId" JOIN "User" u ON u."id" = ep."userId" WHERE aa."organizationId" = ${orgId} ${targetFilter} ORDER BY aa."assignedAt" DESC LIMIT 200`);
      return { category, question, retrievedAt, data: rows };
    }
    if (category === 'policies') {
      const organization = await this.prisma.organization.findUnique({ where: { id: orgId }, select: { name: true, settings: true } });
      const settings = organization?.settings && typeof organization.settings === 'object' && !Array.isArray(organization.settings) ? organization.settings as Record<string, unknown> : {};
      return { category, question, retrievedAt, data: { companyName: organization?.name, configuredPolicies: { attendance: settings.attendancePolicies === true, leave: settings.leavePolicies === true, holidayCalendar: settings.holidayCalendar === true, workSchedules: settings.workSchedules === true }, note: 'Only organization settings currently available in PeoplePilot are included; no policy text is configured here.' } };
    }
    return { category, question, retrievedAt, data: { message: 'No authorized HR category matched this question.' } };
  }

  private intent(question: string): string {
    const q = question.toLowerCase();
    if (/leave|vacation|holiday|time off/.test(q)) return 'leave';
    if (/payslip|pay slip|salary|pf|tds|tax|net pay|bonus|deduction/.test(q)) return 'payroll';
    if (/attendance|punch|clock|worked|absent|check.?in|check.?out/.test(q)) return 'attendance';
    if (/document|aadhaar|aadhar|resume|cv|uploaded|verification/.test(q)) return 'documents';
    if (/training|course|learning|certificate/.test(q)) return 'training';
    if (/ticket|helpdesk|support|hr replied|laptop problem/.test(q)) return 'helpdesk';
    if (/asset|laptop|equipment|serial number|return my/.test(q)) return 'assets';
    if (/policy|policies|working hours|work from home|late arrival|holiday/.test(q)) return 'policies';
    return 'general';
  }

  private async context(user: JwtPayload, question: string): Promise<AiContext> {
    const category = this.intent(question); const retrievedAt = new Date().toISOString();
    if (this.isManager(user)) return this.managerContext(user, question, category, retrievedAt);
    const employee = await this.employee(user);
    if (category === 'attendance') {
      const date = this.localDate(employee.user.timeZone); const result = await this.attendance.findAll(user, { page: 1, pageSize: 31, dateFrom: date, dateTo: date } as never);
      return { category, question, retrievedAt, freshness: date, data: result.data.map((row) => ({ date: row.date, checkInAt: this.dateLabel(row.checkInAt), checkOutAt: this.dateLabel(row.checkOutAt), status: row.status, lateMinutes: row.lateMinutes })) };
    }
    if (category === 'leave') {
      const [balances, applications] = await Promise.all([
        this.leave.listBalances(user, { page: 1, pageSize: 100 } as never),
        this.leave.listApplications(user, { page: 1, pageSize: 50 } as never),
      ]);
      return { category, question, retrievedAt, data: { balances: balances.data.map((row: any) => ({ leaveTypeId: row.leaveType?.id, leaveType: row.leaveType?.name, periodStart: row.periodStart, periodEnd: row.periodEnd, availableDays: this.decimal(row.availableDays), usedDays: this.decimal(row.usedDays), pendingDays: this.decimal(row.pendingDays) })), applications: applications.data.map((row: any) => ({ id: row.id, leaveType: row.leaveType?.name, startDate: row.startDate, endDate: row.endDate, daysRequested: this.decimal(row.daysRequested), status: row.status, submittedAt: row.submittedAt })) } };
    }
    if (category === 'payroll') {
      const rows = await this.payroll.findMyPayrollRecords(user);
      return { category, question, retrievedAt, data: rows.map((row: any) => ({ payrollPeriod: row.payrollPeriod, currency: row.currency, monthlyBaseSalary: this.decimal(row.monthlyBaseSalary), basePay: this.decimal(row.basePay), grossEarnings: this.decimal(row.grossEarnings), totalDeductions: this.decimal(row.totalDeductions), netPay: this.decimal(row.netPay), unpaidDays: this.decimal(row.unpaidDays), payslipDetailLevel: row.payslipDetailLevel })) };
    }
    if (category === 'documents') {
      const rows = await this.prisma.employeeDocument.findMany({ where: { organizationId: user.orgId!, employeeProfileId: employee.id }, select: { id: true, currentVersionNumber: true, updatedAt: true, documentType: { select: { name: true, key: true, isSensitive: true } }, versions: { orderBy: { version: 'desc' }, take: 1, select: { createdAt: true, status: true } } }, orderBy: { updatedAt: 'desc' } });
      return { category, question, retrievedAt, data: rows.map((row) => ({ document: row.documentType.name, key: row.documentType.key, uploaded: row.currentVersionNumber > 0, uploadedAt: row.versions[0]?.createdAt ?? null, verificationStatus: row.versions[0]?.status ?? null, rejectionReason: null })) };
    }
    if (category === 'training') return { category, question, retrievedAt, data: await this.experience.myTraining(user) };
    if (category === 'helpdesk') return { category, question, retrievedAt, data: await this.experience.myTickets(user) };
    if (category === 'assets') return { category, question, retrievedAt, data: await this.experience.myAssets(user) };
    if (category === 'policies') {
      const organization = await this.prisma.organization.findUnique({ where: { id: user.orgId! }, select: { name: true, settings: true } });
      const settings = organization?.settings && typeof organization.settings === 'object' && !Array.isArray(organization.settings) ? organization.settings as Record<string, unknown> : {};
      return { category, question, retrievedAt, data: { companyName: organization?.name, timezone: settings.timezone ?? employee.user.timeZone ?? 'UTC', configuredPolicies: { attendance: settings.attendancePolicies === true, leave: settings.leavePolicies === true, holidayCalendar: settings.holidayCalendar === true, workSchedules: settings.workSchedules === true }, note: 'Only organization settings currently available in PeoplePilot are included; no policy text is configured here.' } };
    }
    return { category, question, retrievedAt, data: { message: 'No authorized HR category matched this question. Ask about attendance, leave, payroll, documents, training, helpdesk, assets, or configured company policies.' } };
  }

  private action(question: string, contextData: any): Action | null {
    const q = question.toLowerCase();
    if (q.match(/(apply|request|take|book).*(leave|vacation|time off)/)) {
      const dates = [...q.matchAll(/\b(20\d{2}-\d{2}-\d{2})\b/g)].map((match) => match[1]);
      const balances = Array.isArray(contextData?.balances) ? contextData.balances : [];
      const requestedType = balances.find((row: any) => row.leaveType && q.includes(String(row.leaveType).toLowerCase()));
      const leaveType = requestedType ?? (balances.length === 1 ? balances[0] : null);
      if (dates.length >= 2 && leaveType?.leaveTypeId) return { kind: 'leave', payload: { leaveTypeId: leaveType.leaveTypeId, startDate: dates[0]!, endDate: dates[1]!, reason: question.trim() } };
    }
    if (q.match(/(create|open|raise|submit).*(ticket|helpdesk|support)/)) return { kind: 'ticket', payload: { category: /laptop|computer|software|it/.test(q) ? 'IT' : 'OTHER', subject: question.trim().slice(0, 160), description: question.trim(), priority: /urgent|critical/.test(q) ? 'HIGH' : 'NORMAL' } };
    if (q.match(/(return|give back|send back).*(laptop|asset|equipment)/)) {
      const asset = Array.isArray(contextData?.assets) && contextData.assets.length === 1 ? contextData.assets[0] : null;
      if (asset?.id) return { kind: 'asset-return', payload: { assetId: asset.id, assetName: asset.name, description: question.trim() } };
    }
    return null;
  }

  async chat(user: JwtPayload, input: EmployeeAiChatDto) {
    this.assertEmployee(user); this.rateLimit(user.sub);
    const question = input.question.trim(); const context = await this.context(user, question); const action = this.action(question, context.data);
    if (action && input.confirmed !== true) return { answer: `I can prepare this ${action.kind === 'ticket' ? 'helpdesk ticket' : 'asset return request'} using your authenticated employee account. Please confirm before I submit it.`, action: { type: action.kind, summary: action.payload, confirmationToken: this.sign(action, user) }, retrievedAt: context.retrievedAt };
    if (action && input.confirmed === true) {
      if (!input.confirmationToken) throw new BadRequestException('A confirmation token is required');
      this.verify(input.confirmationToken, action, user);
      let result: unknown;
      if (action.kind === 'ticket') result = await this.experience.createTicket(user, action.payload as any);
      else if (action.kind === 'leave') result = await this.leave.createApplication(user, action.payload as any);
      else result = await this.experience.createAssetRequest(user, action.payload.assetId!, { requestType: 'RETURN', description: action.payload.description! } as any);
      await this.prisma.auditLog.create({ data: { userId: user.sub, organizationId: user.orgId!, action: `ai.${action.kind}.confirmed`, entityType: 'EmployeeAiAction', entityId: typeof result === 'object' && result && 'id' in result ? String((result as any).id) : action.payload.assetId!, newValues: { category: context.category } } });
      return { answer: `Confirmed. The ${action.kind === 'ticket' ? 'ticket' : action.kind === 'leave' ? 'leave application' : 'asset return request'} was submitted successfully.`, result, retrievedAt: new Date().toISOString() };
    }
    const answer = await this.provider.answer(context);
    return { answer, retrievedAt: context.retrievedAt, source: context.category };
  }
}
