import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { JwtPayload } from '../auth/crypto';
import { PrismaService } from '../prisma/prisma.service';
import { DocumentStorage } from '../documents/document-storage';
import { AssetRequestDto, AssignAssetDto, CreateAssetDto, CreateSupportTicketDto, ResolveAssetRequestDto, ReturnAssetDto, TicketCommentDto, TicketManagementDto, TrainingAssignmentDto, TrainingProgramDto, UpdateAssetDto, UpdateTrainingProgramDto } from './employee-experience.dto';

type Db = PrismaService | Prisma.TransactionClient;

@Injectable()
export class EmployeeExperienceService {
  constructor(private readonly prisma: PrismaService, private readonly storage: DocumentStorage) {}

  private query<T>(db: Db, sql: Prisma.Sql) { return db.$queryRaw<T[]>(sql); }
  private execute(db: Db, sql: Prisma.Sql) { return db.$executeRaw(sql); }
  private organization(user: JwtPayload) {
    if (!user.orgId) throw new ForbiddenException('Organization context is required');
    return user.orgId;
  }
  private permission(user: JwtPayload, key: string) {
    if (!Array.isArray(user.permissions) || !user.permissions.includes(key)) throw new ForbiddenException(`Missing ${key} permission`);
  }
  private async employeeProfile(user: JwtPayload) {
    const orgId = this.organization(user);
    const rows = await this.query<{ id: string }>(this.prisma, Prisma.sql`SELECT ep."id" FROM "EmployeeProfile" ep JOIN "OrganizationMembership" m ON m."userId" = ep."userId" AND m."organizationId" = ep."organizationId" AND m."isActive" = TRUE JOIN "Organization" o ON o."id" = ep."organizationId" AND o."deletedAt" IS NULL WHERE ep."userId" = ${user.sub} AND ep."organizationId" = ${orgId} AND ep."deletedAt" IS NULL LIMIT 1`);
    if (!rows[0]) throw new NotFoundException('Your employee profile was not found');
    return rows[0].id;
  }

  async myTraining(user: JwtPayload) {
    this.permission(user, 'training.self'); const orgId = this.organization(user); const employeeId = await this.employeeProfile(user);
    return this.query(this.prisma, Prisma.sql`SELECT e."id" AS "enrollmentId", e."status", e."startedAt", e."completedAt", e."createdAt" AS "assignedAt", p."id" AS "programId", p."title", p."description", p."learningObjectives", p."provider", p."instructor", p."startsAt", p."endsAt" FROM "TrainingEnrollment" e JOIN "TrainingProgram" p ON p."id" = e."programId" AND p."organizationId" = e."organizationId" WHERE e."organizationId" = ${orgId} AND e."employeeProfileId" = ${employeeId} AND e."status" <> 'CANCELLED' AND p."archivedAt" IS NULL ORDER BY COALESCE(p."startsAt", e."createdAt") DESC`);
  }

  async trainingCatalog(user: JwtPayload) {
    this.permission(user, 'training.self'); const orgId = this.organization(user); const employeeId = await this.employeeProfile(user);
    return this.query(this.prisma, Prisma.sql`SELECT p."id", p."title", p."description", p."learningObjectives", p."provider", p."instructor", p."startsAt", p."endsAt", e."id" AS "enrollmentId", e."status" AS "enrollmentStatus" FROM "TrainingProgram" p LEFT JOIN "TrainingEnrollment" e ON e."programId" = p."id" AND e."organizationId" = p."organizationId" AND e."employeeProfileId" = ${employeeId} AND e."status" <> 'CANCELLED' WHERE p."organizationId" = ${orgId} AND p."isPublished" = TRUE AND p."archivedAt" IS NULL ORDER BY p."createdAt" DESC`);
  }

  async enrollSelfTraining(user: JwtPayload, programId: string) {
    this.permission(user, 'training.self'); const orgId = this.organization(user); const employeeId = await this.employeeProfile(user);
    const program = await this.query<{ id: string }>(this.prisma, Prisma.sql`SELECT "id" FROM "TrainingProgram" WHERE "id" = ${programId} AND "organizationId" = ${orgId} AND "isPublished" = TRUE AND "archivedAt" IS NULL`);
    if (!program[0]) throw new NotFoundException('Published training program not found');
    const rows = await this.query(this.prisma, Prisma.sql`INSERT INTO "TrainingEnrollment" ("id", "organizationId", "programId", "employeeProfileId", "status", "assignedById", "createdAt", "updatedAt") VALUES (${randomUUID()}, ${orgId}, ${programId}, ${employeeId}, 'ENROLLED', ${user.sub}, NOW(), NOW()) ON CONFLICT ("organizationId", "programId", "employeeProfileId") DO UPDATE SET "status" = CASE WHEN "TrainingEnrollment"."status" = 'CANCELLED' THEN 'ENROLLED' ELSE "TrainingEnrollment"."status" END, "updatedAt" = NOW() RETURNING "id", "status"`);
    return rows[0];
  }

  async manageTraining(user: JwtPayload) {
    this.permission(user, 'training.manage'); const orgId = this.organization(user);
    return this.query(this.prisma, Prisma.sql`SELECT p."id", p."title", p."description", p."learningObjectives", p."provider", p."instructor", p."startsAt", p."endsAt", p."isPublished", COUNT(e."id") FILTER (WHERE e."status" <> 'CANCELLED')::int AS "assignedCount", COUNT(e."id") FILTER (WHERE e."status" = 'COMPLETED')::int AS "completedCount" FROM "TrainingProgram" p LEFT JOIN "TrainingEnrollment" e ON e."programId" = p."id" AND e."organizationId" = p."organizationId" WHERE p."organizationId" = ${orgId} AND p."archivedAt" IS NULL GROUP BY p."id" ORDER BY p."createdAt" DESC`);
  }

  async trainingManagementOptions(user: JwtPayload) {
    this.permission(user, 'training.manage'); const orgId = this.organization(user);
    const [departments, employees] = await Promise.all([
      this.query(this.prisma, Prisma.sql`SELECT "id", "name" FROM "Department" WHERE "organizationId" = ${orgId} ORDER BY "name"`),
      this.query(this.prisma, Prisma.sql`SELECT ep."id", ep."employeeId", u."firstName", u."lastName" FROM "EmployeeProfile" ep JOIN "User" u ON u."id" = ep."userId" WHERE ep."organizationId" = ${orgId} AND ep."deletedAt" IS NULL ORDER BY u."lastName", u."firstName"`),
    ]);
    return { departments, employees };
  }

  async trainingEnrollments(user: JwtPayload) {
    this.permission(user, 'training.manage'); const orgId = this.organization(user);
    return this.query(this.prisma, Prisma.sql`SELECT e."id", e."status", e."startedAt", e."completedAt", e."createdAt" AS "assignedAt", p."title", ep."id" AS "employeeProfileId", ep."employeeId", u."firstName", u."lastName", u."email" FROM "TrainingEnrollment" e JOIN "TrainingProgram" p ON p."id" = e."programId" AND p."organizationId" = e."organizationId" JOIN "EmployeeProfile" ep ON ep."id" = e."employeeProfileId" AND ep."organizationId" = e."organizationId" JOIN "User" u ON u."id" = ep."userId" WHERE e."organizationId" = ${orgId} AND e."status" <> 'CANCELLED' ORDER BY CASE e."status" WHEN 'COMPLETION_PENDING' THEN 0 ELSE 1 END, e."updatedAt" DESC`);
  }

  async createTraining(user: JwtPayload, input: TrainingProgramDto) {
    this.permission(user, 'training.manage'); const orgId = this.organization(user); const id = randomUUID();
    const objectives = input.learningObjectives.map((item) => Prisma.sql`${item.trim()}`);
    const objectivesSql = objectives.length ? Prisma.sql`ARRAY[${Prisma.join(objectives)}]::text[]` : Prisma.sql`ARRAY[]::text[]`;
    const rows = await this.query(this.prisma, Prisma.sql`INSERT INTO "TrainingProgram" ("id", "organizationId", "title", "description", "learningObjectives", "provider", "instructor", "startsAt", "endsAt", "isPublished", "createdById", "createdAt", "updatedAt") VALUES (${id}, ${orgId}, ${input.title.trim()}, ${input.description.trim()}, ${objectivesSql}, ${input.provider?.trim() ?? null}, ${input.instructor?.trim() ?? null}, ${input.startsAt ? new Date(input.startsAt) : null}, ${input.endsAt ? new Date(input.endsAt) : null}, ${input.isPublished ?? false}, ${user.sub}, NOW(), NOW()) RETURNING "id", "title", "isPublished"`);
    return rows[0];
  }

  async updateTraining(user: JwtPayload, programId: string, input: UpdateTrainingProgramDto) {
    this.permission(user, 'training.manage'); const orgId = this.organization(user);
    const objectives = input.learningObjectives?.map((item) => Prisma.sql`${item.trim()}`);
    const objectivesSql = objectives ? (objectives.length ? Prisma.sql`ARRAY[${Prisma.join(objectives)}]::text[]` : Prisma.sql`ARRAY[]::text[]`) : null;
    const rows = await this.query(this.prisma, Prisma.sql`UPDATE "TrainingProgram" SET
      "title" = CASE WHEN ${input.title !== undefined} THEN ${input.title?.trim() ?? null} ELSE "title" END,
      "description" = CASE WHEN ${input.description !== undefined} THEN ${input.description?.trim() ?? null} ELSE "description" END,
      "learningObjectives" = CASE WHEN ${objectivesSql !== null} THEN ${objectivesSql ?? Prisma.sql`ARRAY[]::text[]`} ELSE "learningObjectives" END,
      "provider" = CASE WHEN ${input.provider !== undefined} THEN ${input.provider?.trim() ?? null} ELSE "provider" END,
      "instructor" = CASE WHEN ${input.instructor !== undefined} THEN ${input.instructor?.trim() ?? null} ELSE "instructor" END,
      "startsAt" = CASE WHEN ${input.startsAt !== undefined} THEN ${input.startsAt ? new Date(input.startsAt) : null} ELSE "startsAt" END,
      "endsAt" = CASE WHEN ${input.endsAt !== undefined} THEN ${input.endsAt ? new Date(input.endsAt) : null} ELSE "endsAt" END,
      "isPublished" = CASE WHEN ${input.isPublished !== undefined} THEN ${input.isPublished ?? false} ELSE "isPublished" END,
      "archivedAt" = CASE WHEN ${input.archived === true} THEN NOW() WHEN ${input.archived === false} THEN NULL ELSE "archivedAt" END,
      "updatedAt" = NOW() WHERE "id" = ${programId} AND "organizationId" = ${orgId} RETURNING "id", "title", "isPublished", "archivedAt"`);
    if (!rows[0]) throw new NotFoundException('Training program not found'); return rows[0];
  }

  async assignTraining(user: JwtPayload, programId: string, input: TrainingAssignmentDto) {
    this.permission(user, 'training.manage'); const orgId = this.organization(user);
    if (!input.employeeProfileIds?.length && !input.departmentId) throw new ConflictException('Choose employees or a department to assign training');
    const program = await this.query<{ id: string }>(this.prisma, Prisma.sql`SELECT "id" FROM "TrainingProgram" WHERE "id" = ${programId} AND "organizationId" = ${orgId} AND "archivedAt" IS NULL`);
    if (!program[0]) throw new NotFoundException('Training program not found');
    const employeeFilter = input.employeeProfileIds?.length ? Prisma.sql`"id" IN (${Prisma.join(input.employeeProfileIds.map((id) => Prisma.sql`${id}`))})` : Prisma.sql`FALSE`;
    const departmentFilter = input.departmentId ? Prisma.sql`"departmentId" = ${input.departmentId}` : Prisma.sql`FALSE`;
    const employees = await this.query<{ id: string }>(this.prisma, Prisma.sql`SELECT "id" FROM "EmployeeProfile" WHERE "organizationId" = ${orgId} AND "deletedAt" IS NULL AND (${employeeFilter} OR ${departmentFilter})`);
    if (!employees.length) throw new NotFoundException('No active employees matched this assignment');
    let created = 0;
    for (const employee of employees) {
      const result = await this.execute(this.prisma, Prisma.sql`INSERT INTO "TrainingEnrollment" ("id", "organizationId", "programId", "employeeProfileId", "status", "assignedById", "createdAt", "updatedAt") VALUES (${randomUUID()}, ${orgId}, ${programId}, ${employee.id}, 'ASSIGNED', ${user.sub}, NOW(), NOW()) ON CONFLICT ("organizationId", "programId", "employeeProfileId") DO NOTHING`);
      created += result;
    }
    return { matchedEmployees: employees.length, newEnrollments: created };
  }

  async startTraining(user: JwtPayload, enrollmentId: string) {
    this.permission(user, 'training.self'); const orgId = this.organization(user); const employeeId = await this.employeeProfile(user);
    const rows = await this.query(this.prisma, Prisma.sql`UPDATE "TrainingEnrollment" SET "status" = CASE WHEN "status" = 'ASSIGNED' THEN 'ENROLLED' WHEN "status" = 'ENROLLED' THEN 'IN_PROGRESS' ELSE "status" END, "startedAt" = COALESCE("startedAt", NOW()), "updatedAt" = NOW() WHERE "id" = ${enrollmentId} AND "organizationId" = ${orgId} AND "employeeProfileId" = ${employeeId} AND "status" IN ('ASSIGNED','ENROLLED','IN_PROGRESS') RETURNING "id", "status", "startedAt"`);
    if (!rows[0]) throw new NotFoundException('Assigned training enrollment not found'); return rows[0];
  }

  async requestTrainingCompletion(user: JwtPayload, enrollmentId: string) {
    this.permission(user, 'training.self'); const orgId = this.organization(user); const employeeId = await this.employeeProfile(user);
    const rows = await this.query(this.prisma, Prisma.sql`UPDATE "TrainingEnrollment" SET "status" = 'COMPLETION_PENDING', "updatedAt" = NOW() WHERE "id" = ${enrollmentId} AND "organizationId" = ${orgId} AND "employeeProfileId" = ${employeeId} AND "status" = 'IN_PROGRESS' RETURNING "id", "status"`);
    if (!rows[0]) throw new ConflictException('Only in-progress training can be submitted for completion review'); return rows[0];
  }

  async completeTraining(user: JwtPayload, enrollmentId: string) {
    this.permission(user, 'training.manage'); const orgId = this.organization(user);
    const rows = await this.query(this.prisma, Prisma.sql`UPDATE "TrainingEnrollment" SET "status" = 'COMPLETED', "completedAt" = NOW(), "updatedAt" = NOW() WHERE "id" = ${enrollmentId} AND "organizationId" = ${orgId} AND "status" = 'COMPLETION_PENDING' RETURNING "id", "status", "completedAt"`);
    if (!rows[0]) throw new NotFoundException('Completion request not found'); return rows[0];
  }

  async myTickets(user: JwtPayload) {
    this.permission(user, 'helpdesk.self'); const orgId = this.organization(user); const employeeId = await this.employeeProfile(user);
    return this.query(this.prisma, Prisma.sql`SELECT t."id", t."category", t."subject", t."description", t."priority", t."status", t."createdAt", t."updatedAt", t."resolvedAt", (SELECT COUNT(*)::int FROM "SupportTicketComment" c WHERE c."ticketId" = t."id" AND c."organizationId" = t."organizationId" AND c."isInternal" = FALSE) AS "replyCount" FROM "SupportTicket" t WHERE t."organizationId" = ${orgId} AND t."employeeProfileId" = ${employeeId} ORDER BY t."updatedAt" DESC`);
  }

  async manageTickets(user: JwtPayload) {
    this.permission(user, 'helpdesk.manage'); const orgId = this.organization(user);
    return this.query(this.prisma, Prisma.sql`SELECT t."id", t."employeeProfileId", u."firstName", u."lastName", ep."employeeId", t."category", t."subject", t."priority", t."status", t."assigneeId", t."createdAt", t."updatedAt" FROM "SupportTicket" t JOIN "EmployeeProfile" ep ON ep."id" = t."employeeProfileId" AND ep."organizationId" = t."organizationId" JOIN "User" u ON u."id" = ep."userId" WHERE t."organizationId" = ${orgId} ORDER BY CASE t."priority" WHEN 'HIGH' THEN 0 WHEN 'NORMAL' THEN 1 ELSE 2 END, t."updatedAt" DESC`);
  }

  async createTicket(user: JwtPayload, input: CreateSupportTicketDto) {
    this.permission(user, 'helpdesk.self'); const orgId = this.organization(user); const employeeId = await this.employeeProfile(user); const id = randomUUID();
    const rows = await this.query(this.prisma, Prisma.sql`INSERT INTO "SupportTicket" ("id", "organizationId", "employeeProfileId", "category", "subject", "description", "priority", "status", "createdAt", "updatedAt") VALUES (${id}, ${orgId}, ${employeeId}, ${input.category}, ${input.subject.trim()}, ${input.description.trim()}, ${input.priority ?? 'NORMAL'}, 'OPEN', NOW(), NOW()) RETURNING "id", "category", "subject", "priority", "status", "createdAt"`);
    return rows[0];
  }

  private async authorizedTicket(user: JwtPayload, ticketId: string) {
    const orgId = this.organization(user); const manager = user.permissions.includes('helpdesk.manage');
    const employeeId = manager ? null : await this.employeeProfile(user);
    const rows = await this.query<{ id: string; employeeProfileId: string; organizationId: string }>(this.prisma, Prisma.sql`SELECT "id", "employeeProfileId", "organizationId" FROM "SupportTicket" WHERE "id" = ${ticketId} AND "organizationId" = ${orgId} AND (${employeeId ? Prisma.sql`"employeeProfileId" = ${employeeId}` : Prisma.sql`TRUE`})`);
    if (!rows[0]) throw new NotFoundException('Support ticket not found'); return rows[0];
  }

  async ticketDetail(user: JwtPayload, ticketId: string) {
    this.permission(user, 'helpdesk.self'); const ticket = await this.authorizedTicket(user, ticketId); const canSeeInternal = user.permissions.includes('helpdesk.internal');
    const [details, comments, attachments] = await Promise.all([
      this.query<Record<string, unknown>>(this.prisma, Prisma.sql`SELECT "id", "category", "subject", "description", "priority", "status", "assigneeId", "createdAt", "updatedAt", "resolvedAt" FROM "SupportTicket" WHERE "id" = ${ticket.id} AND "organizationId" = ${ticket.organizationId}`),
      this.query(this.prisma, Prisma.sql`SELECT c."id", c."body", c."isInternal", c."createdAt", u."firstName", u."lastName" FROM "SupportTicketComment" c JOIN "User" u ON u."id" = c."authorId" WHERE c."ticketId" = ${ticket.id} AND c."organizationId" = ${ticket.organizationId} AND (${canSeeInternal ? Prisma.sql`TRUE` : Prisma.sql`c."isInternal" = FALSE`}) ORDER BY c."createdAt"`),
      this.query(this.prisma, Prisma.sql`SELECT "id", "filename", "mimeType", "fileSize", "createdAt" FROM "SupportTicketAttachment" WHERE "ticketId" = ${ticket.id} AND "organizationId" = ${ticket.organizationId} ORDER BY "createdAt"`),
    ]);
    return { ...details[0], comments, attachments };
  }

  async addTicketComment(user: JwtPayload, ticketId: string, input: TicketCommentDto) {
    this.permission(user, 'helpdesk.self'); const ticket = await this.authorizedTicket(user, ticketId);
    const isInternal = input.isInternal === true;
    if (isInternal) this.permission(user, 'helpdesk.internal');
    const id = randomUUID();
    const rows = await this.query(this.prisma, Prisma.sql`INSERT INTO "SupportTicketComment" ("id", "organizationId", "ticketId", "authorId", "body", "isInternal", "createdAt") VALUES (${id}, ${ticket.organizationId}, ${ticket.id}, ${user.sub}, ${input.body.trim()}, ${isInternal}, NOW()) RETURNING "id", "body", "isInternal", "createdAt"`);
    await this.execute(this.prisma, Prisma.sql`UPDATE "SupportTicket" SET "updatedAt" = NOW() WHERE "id" = ${ticket.id} AND "organizationId" = ${ticket.organizationId}`);
    return rows[0];
  }

  async updateTicket(user: JwtPayload, ticketId: string, input: TicketManagementDto) {
    this.permission(user, 'helpdesk.manage'); const ticket = await this.authorizedTicket(user, ticketId); let assignee = input.assigneeId ?? null;
    if (assignee) {
      const member = await this.query(this.prisma, Prisma.sql`SELECT 1 FROM "OrganizationMembership" m JOIN "Role" r ON r."id" = m."roleId" WHERE m."userId" = ${assignee} AND m."organizationId" = ${ticket.organizationId} AND m."isActive" = TRUE AND r."key" IN ('org_admin','hr_manager')`);
      if (!member.length) throw new NotFoundException('Active HR assignee not found in this organization');
    }
    const rows = await this.query(this.prisma, Prisma.sql`UPDATE "SupportTicket" SET "status" = COALESCE(${input.status ?? null}, "status"), "assigneeId" = CASE WHEN ${input.assigneeId !== undefined} THEN ${assignee} ELSE "assigneeId" END, "resolvedAt" = CASE WHEN ${input.status === 'RESOLVED' || input.status === 'CLOSED'} THEN NOW() WHEN ${input.status ? true : false} THEN NULL ELSE "resolvedAt" END, "updatedAt" = NOW() WHERE "id" = ${ticket.id} AND "organizationId" = ${ticket.organizationId} RETURNING "id", "status", "assigneeId", "updatedAt"`);
    return rows[0];
  }

  async uploadTicketAttachment(user: JwtPayload, ticketId: string, file?: { buffer: Buffer; originalname: string; mimetype: string; size: number }) {
    this.permission(user, 'helpdesk.self'); const ticket = await this.authorizedTicket(user, ticketId); const stored = await this.storage.save(file);
    const id = randomUUID();
    try {
      const rows = await this.query(this.prisma, Prisma.sql`INSERT INTO "SupportTicketAttachment" ("id", "organizationId", "ticketId", "storageKey", "filename", "mimeType", "fileSize", "uploadedById", "createdAt") VALUES (${id}, ${ticket.organizationId}, ${ticket.id}, ${stored.storageKey}, ${stored.originalFilename}, ${stored.mimeType}, ${stored.fileSize}, ${user.sub}, NOW()) RETURNING "id", "filename", "mimeType", "fileSize", "createdAt"`);
      return rows[0];
    } catch (error) { await this.storage.remove(stored.storageKey); throw error; }
  }

  async ticketAttachment(user: JwtPayload, attachmentId: string) {
    this.permission(user, 'helpdesk.self'); const orgId = this.organization(user); const manager = user.permissions.includes('helpdesk.manage'); const employeeId = manager ? null : await this.employeeProfile(user);
    const rows = await this.query<{ storageKey: string; filename: string; mimeType: string }>(this.prisma, Prisma.sql`SELECT a."storageKey", a."filename", a."mimeType" FROM "SupportTicketAttachment" a JOIN "SupportTicket" t ON t."id" = a."ticketId" AND t."organizationId" = a."organizationId" WHERE a."id" = ${attachmentId} AND a."organizationId" = ${orgId} AND (${employeeId ? Prisma.sql`t."employeeProfileId" = ${employeeId}` : Prisma.sql`TRUE`})`);
    if (!rows[0]) throw new NotFoundException('Ticket attachment not found'); return { ...rows[0], data: await this.storage.read(rows[0].storageKey) };
  }

  async myAssets(user: JwtPayload) {
    this.permission(user, 'assets.self'); const orgId = this.organization(user); const employeeId = await this.employeeProfile(user);
    const [assets, requests] = await Promise.all([
      this.query(this.prisma, Prisma.sql`SELECT a."id", a."name", a."category", a."tagNumber", a."serialNumber", a."condition", a."status", x."id" AS "assignmentId", x."assignedAt", x."conditionAtAssignment" FROM "HrAssetAssignment" x JOIN "HrAsset" a ON a."id" = x."assetId" AND a."organizationId" = x."organizationId" WHERE x."organizationId" = ${orgId} AND x."employeeProfileId" = ${employeeId} AND x."status" = 'ASSIGNED' ORDER BY x."assignedAt" DESC`),
      this.query(this.prisma, Prisma.sql`SELECT r."id", r."assetId", a."name" AS "assetName", a."tagNumber", r."requestType", r."description", r."status", r."createdAt", r."updatedAt" FROM "AssetRequest" r JOIN "HrAsset" a ON a."id" = r."assetId" AND a."organizationId" = r."organizationId" WHERE r."organizationId" = ${orgId} AND r."employeeProfileId" = ${employeeId} ORDER BY r."createdAt" DESC`),
    ]); return { assets, requests };
  }

  async manageAssets(user: JwtPayload) {
    this.permission(user, 'assets.manage'); const orgId = this.organization(user);
    return this.query(this.prisma, Prisma.sql`SELECT a."id", a."name", a."category", a."tagNumber", a."serialNumber", a."condition", a."status", x."employeeProfileId", ep."employeeId", u."firstName", u."lastName", x."assignedAt" FROM "HrAsset" a LEFT JOIN "HrAssetAssignment" x ON x."assetId" = a."id" AND x."organizationId" = a."organizationId" AND x."status" = 'ASSIGNED' LEFT JOIN "EmployeeProfile" ep ON ep."id" = x."employeeProfileId" AND ep."organizationId" = x."organizationId" LEFT JOIN "User" u ON u."id" = ep."userId" WHERE a."organizationId" = ${orgId} ORDER BY a."status", a."category", a."name"`);
  }

  async assetEmployeeOptions(user: JwtPayload) {
    this.permission(user, 'assets.manage'); const orgId = this.organization(user);
    return this.query(this.prisma, Prisma.sql`SELECT ep."id", ep."employeeId", u."firstName", u."lastName", u."email" FROM "EmployeeProfile" ep JOIN "User" u ON u."id" = ep."userId" WHERE ep."organizationId" = ${orgId} AND ep."deletedAt" IS NULL ORDER BY u."lastName", u."firstName"`);
  }

  async createAsset(user: JwtPayload, input: CreateAssetDto) {
    this.permission(user, 'assets.manage'); const orgId = this.organization(user); const id = randomUUID();
    const rows = await this.query(this.prisma, Prisma.sql`INSERT INTO "HrAsset" ("id", "organizationId", "name", "category", "tagNumber", "serialNumber", "condition", "status", "createdById", "createdAt", "updatedAt") VALUES (${id}, ${orgId}, ${input.name.trim()}, ${input.category.trim()}, ${input.tagNumber.trim()}, ${input.serialNumber?.trim() ?? null}, ${input.condition ?? 'GOOD'}, 'AVAILABLE', ${user.sub}, NOW(), NOW()) RETURNING "id", "name", "category", "tagNumber", "condition", "status"`);
    return rows[0];
  }

  async updateAsset(user: JwtPayload, assetId: string, input: UpdateAssetDto) {
    this.permission(user, 'assets.manage'); const orgId = this.organization(user);
    const rows = await this.query(this.prisma, Prisma.sql`UPDATE "HrAsset" SET "condition" = COALESCE(${input.condition ?? null}, "condition"), "status" = CASE WHEN "status" = 'ASSIGNED' THEN 'ASSIGNED' ELSE COALESCE(${input.status ?? null}, "status") END, "updatedAt" = NOW() WHERE "id" = ${assetId} AND "organizationId" = ${orgId} RETURNING "id", "condition", "status"`);
    if (!rows[0]) throw new NotFoundException('Asset not found'); return rows[0];
  }

  async assignAsset(user: JwtPayload, assetId: string, input: AssignAssetDto) {
    this.permission(user, 'assets.manage'); const orgId = this.organization(user); const assignmentId = randomUUID();
    return this.prisma.$transaction(async (tx) => {
      const employee = await this.query<{ id: string }>(tx, Prisma.sql`SELECT "id" FROM "EmployeeProfile" WHERE "id" = ${input.employeeProfileId} AND "organizationId" = ${orgId} AND "deletedAt" IS NULL`);
      if (!employee[0]) throw new NotFoundException('Employee not found in this organization');
      const asset = await this.query<{ id: string; condition: string }>(tx, Prisma.sql`UPDATE "HrAsset" SET "status" = 'ASSIGNED', "updatedAt" = NOW() WHERE "id" = ${assetId} AND "organizationId" = ${orgId} AND "status" = 'AVAILABLE' RETURNING "id", "condition"`);
      if (!asset[0]) throw new ConflictException('Asset is not available for assignment');
      const rows = await this.query(tx, Prisma.sql`INSERT INTO "HrAssetAssignment" ("id", "organizationId", "assetId", "employeeProfileId", "assignedById", "assignedAt", "conditionAtAssignment", "status") VALUES (${assignmentId}, ${orgId}, ${assetId}, ${input.employeeProfileId}, ${user.sub}, NOW(), ${asset[0].condition}, 'ASSIGNED') RETURNING "id", "assetId", "employeeProfileId", "assignedAt", "status"`);
      return rows[0];
    });
  }

  async returnAsset(user: JwtPayload, assignmentId: string, input: ReturnAssetDto) {
    this.permission(user, 'assets.manage'); const orgId = this.organization(user);
    return this.prisma.$transaction(async (tx) => {
      const rows = await this.query<{ assetId: string }>(tx, Prisma.sql`UPDATE "HrAssetAssignment" SET "status" = 'RETURNED', "returnedAt" = NOW(), "conditionAtReturn" = ${input.condition} WHERE "id" = ${assignmentId} AND "organizationId" = ${orgId} AND "status" = 'ASSIGNED' RETURNING "assetId"`);
      if (!rows[0]) throw new NotFoundException('Active assignment not found');
      await this.execute(tx, Prisma.sql`UPDATE "HrAsset" SET "status" = CASE WHEN ${input.condition} = 'DAMAGED' THEN 'MAINTENANCE' ELSE 'AVAILABLE' END, "condition" = ${input.condition}, "updatedAt" = NOW() WHERE "id" = ${rows[0].assetId} AND "organizationId" = ${orgId}`);
      return { assignmentId, returned: true, condition: input.condition };
    });
  }

  async assetHistory(user: JwtPayload, assetId: string) {
    this.permission(user, 'assets.manage'); const orgId = this.organization(user);
    const asset = await this.query(this.prisma, Prisma.sql`SELECT "id" FROM "HrAsset" WHERE "id" = ${assetId} AND "organizationId" = ${orgId}`);
    if (!asset[0]) throw new NotFoundException('Asset not found');
    return this.query(this.prisma, Prisma.sql`SELECT x."id", x."employeeProfileId", ep."employeeId", u."firstName", u."lastName", x."assignedAt", x."returnedAt", x."conditionAtAssignment", x."conditionAtReturn", x."status" FROM "HrAssetAssignment" x JOIN "EmployeeProfile" ep ON ep."id" = x."employeeProfileId" AND ep."organizationId" = x."organizationId" JOIN "User" u ON u."id" = ep."userId" WHERE x."assetId" = ${assetId} AND x."organizationId" = ${orgId} ORDER BY x."assignedAt" DESC`);
  }

  async createAssetRequest(user: JwtPayload, assetId: string, input: AssetRequestDto) {
    this.permission(user, 'assets.self'); const orgId = this.organization(user); const employeeId = await this.employeeProfile(user);
    const assignment = await this.query(this.prisma, Prisma.sql`SELECT "id" FROM "HrAssetAssignment" WHERE "assetId" = ${assetId} AND "organizationId" = ${orgId} AND "employeeProfileId" = ${employeeId} AND "status" = 'ASSIGNED'`);
    if (!assignment[0]) throw new NotFoundException('Assigned asset not found');
    const rows = await this.query(this.prisma, Prisma.sql`INSERT INTO "AssetRequest" ("id", "organizationId", "assetId", "employeeProfileId", "requestType", "description", "returnCondition", "status", "createdAt", "updatedAt") VALUES (${randomUUID()}, ${orgId}, ${assetId}, ${employeeId}, ${input.requestType}, ${input.description.trim()}, ${input.requestType === 'RETURN' ? input.returnCondition ?? null : null}, 'OPEN', NOW(), NOW()) RETURNING "id", "requestType", "status", "returnCondition", "createdAt"`);
    return rows[0];
  }

  async assetRequests(user: JwtPayload, management = false) {
    const orgId = this.organization(user); const employeeId = management ? null : await this.employeeProfile(user);
    this.permission(user, management ? 'assets.manage' : 'assets.self');
    return this.query(this.prisma, Prisma.sql`SELECT r."id", r."employeeProfileId", ep."employeeId", u."firstName", u."lastName", r."assetId", a."name" AS "assetName", a."tagNumber", r."requestType", r."description", r."returnCondition", r."status", r."createdAt", r."updatedAt" FROM "AssetRequest" r JOIN "EmployeeProfile" ep ON ep."id" = r."employeeProfileId" AND ep."organizationId" = r."organizationId" JOIN "User" u ON u."id" = ep."userId" JOIN "HrAsset" a ON a."id" = r."assetId" AND a."organizationId" = r."organizationId" WHERE r."organizationId" = ${orgId} AND (${employeeId ? Prisma.sql`r."employeeProfileId" = ${employeeId}` : Prisma.sql`TRUE`}) ORDER BY r."createdAt" DESC`);
  }

  async resolveAssetRequest(user: JwtPayload, requestId: string, input: ResolveAssetRequestDto) {
    this.permission(user, 'assets.manage'); const orgId = this.organization(user);
    return this.prisma.$transaction(async (tx) => {
      const rows = await this.query<{ assetId: string; requestType: string; employeeProfileId: string; returnCondition: string | null }>(tx, Prisma.sql`UPDATE "AssetRequest" SET "status" = ${input.status}, "resolvedById" = ${user.sub}, "updatedAt" = NOW() WHERE "id" = ${requestId} AND "organizationId" = ${orgId} AND "status" IN ('OPEN','IN_PROGRESS') RETURNING "assetId", "requestType", "employeeProfileId", "returnCondition"`);
      if (!rows[0]) throw new NotFoundException('Open asset request not found');
      if (input.status === 'RESOLVED' && rows[0].requestType === 'RETURN') {
        const asset = await this.query<{ condition: string }>(tx, Prisma.sql`SELECT "condition" FROM "HrAsset" WHERE "id" = ${rows[0].assetId} AND "organizationId" = ${orgId}`);
        const condition = input.condition ?? rows[0].returnCondition ?? asset[0]?.condition ?? 'GOOD';
        const assignment = await this.query(tx, Prisma.sql`UPDATE "HrAssetAssignment" SET "status" = 'RETURNED', "returnedAt" = NOW(), "conditionAtReturn" = ${condition} WHERE "assetId" = ${rows[0].assetId} AND "organizationId" = ${orgId} AND "employeeProfileId" = ${rows[0].employeeProfileId} AND "status" = 'ASSIGNED' RETURNING "id"`);
        if (!assignment[0]) throw new NotFoundException('Active asset assignment not found');
        await this.execute(tx, Prisma.sql`UPDATE "HrAsset" SET "condition" = ${condition}, "status" = CASE WHEN ${condition} = 'DAMAGED' THEN 'MAINTENANCE' ELSE 'AVAILABLE' END, "updatedAt" = NOW() WHERE "id" = ${rows[0].assetId} AND "organizationId" = ${orgId}`);
      } else if (input.condition) {
        await this.execute(tx, Prisma.sql`UPDATE "HrAsset" SET "condition" = ${input.condition}, "status" = CASE WHEN ${input.condition} = 'DAMAGED' THEN 'MAINTENANCE' ELSE "status" END, "updatedAt" = NOW() WHERE "id" = ${rows[0].assetId} AND "organizationId" = ${orgId}`);
      }
      return { requestId, status: input.status };
    });
  }
}
