import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, VendorStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedRequest } from '../auth/auth.types';
import { CreateVendorDto, UpdateVendorDto, VendorListQueryDto } from './dto/vendor.dto';

type Actor = NonNullable<AuthenticatedRequest['user']>;
type VendorFilter = Omit<VendorListQueryDto, 'page' | 'limit' | 'sortBy' | 'sortOrder'>;

@Injectable()
export class VendorsService {
  constructor(private readonly prisma: PrismaService) {}

  private async authorize(actor: Actor, write = false) {
    if (!actor.orgId) throw new ForbiddenException('Organization context is required');
    const membership = await this.prisma.organizationMembership.findFirst({
      where: { userId: actor.sub, organizationId: actor.orgId, isActive: true, organization: { deletedAt: null } },
      include: { role: { include: { permissions: { include: { permission: true } } } } },
    });
    if (!membership) throw new ForbiddenException('No active organization membership');
    const roleKey = membership.role?.key;
    if (roleKey === 'org_admin') return { organizationId: actor.orgId, roleKey };
    const permissions = membership.role?.permissions.map(({ permission }) => permission.key) ?? [];
    const permission = write ? 'vendors.manage' : 'vendors.view';
    if (permissions.includes(permission) || (!write && permissions.includes('vendors.manage'))) return { organizationId: actor.orgId, roleKey };
    throw new ForbiddenException(`Missing ${permission} permission`);
  }

  private filter(organizationId: string, query: VendorFilter): Prisma.VendorWhereInput {
    const where: Prisma.VendorWhereInput = { organizationId, archivedAt: null };
    if (query.status) where.status = query.status;
    if (query.category) where.category = { equals: query.category, mode: 'insensitive' };
    if (query.search?.trim()) {
      const search = query.search.trim();
      where.OR = ['vendorName', 'email', 'contactPerson', 'category'].map((field) => ({ [field]: { contains: search, mode: 'insensitive' } })) as Prisma.VendorWhereInput[];
    }
    if (query.from || query.to) {
      where.createdAt = { ...(query.from ? { gte: new Date(query.from) } : {}), ...(query.to ? { lte: new Date(query.to) } : {}) };
    }
    return where;
  }

  private async audit(organizationId: string, actorId: string, action: string, id: string, oldValues?: Prisma.InputJsonValue, newValues?: Prisma.InputJsonValue) {
    return this.prisma.auditLog.create({ data: { organizationId, userId: actorId, action, entityType: 'Vendor', entityId: id, oldValues, newValues } });
  }

  async create(actor: Actor, dto: CreateVendorDto) {
    const { organizationId, roleKey } = await this.authorize(actor, true);
    if (dto.rating !== undefined && roleKey !== 'org_admin') throw new ForbiddenException('Only organization administrators may set vendor ratings');
    const duplicate = await this.prisma.vendor.findFirst({ where: { organizationId, archivedAt: null, vendorName: { equals: dto.vendorName.trim(), mode: 'insensitive' }, category: { equals: dto.category.trim(), mode: 'insensitive' } }, select: { id: true } });
    if (duplicate) throw new ConflictException('A vendor with this name and category already exists in your organization');
    try {
      return await this.prisma.$transaction(async (tx) => {
        const vendor = await tx.vendor.create({ data: { ...dto, email: dto.email?.trim().toLowerCase() || null, vendorName: dto.vendorName.trim(), category: dto.category.trim(), contactPerson: dto.contactPerson.trim(), organizationId, createdById: actor.sub } });
        await tx.auditLog.create({ data: { organizationId, userId: actor.sub, action: 'vendor.create', entityType: 'Vendor', entityId: vendor.id, newValues: { vendorName: vendor.vendorName, category: vendor.category, status: vendor.status } } });
        return vendor;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException('A vendor with matching unique details already exists in your organization');
      throw error;
    }
  }

  async list(actor: Actor, query: VendorListQueryDto) {
    const { organizationId } = await this.authorize(actor);
    if (query.from && query.to && new Date(query.from) > new Date(query.to)) throw new BadRequestException('The start date must not be after the end date');
    const where = this.filter(organizationId, query);
    const allowedSort = ['vendorName', 'category', 'contactPerson', 'status', 'rating', 'createdAt', 'updatedAt'];
    const sortBy = allowedSort.includes(query.sortBy ?? '') ? query.sortBy! : 'createdAt';
    const sortOrder: Prisma.SortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.vendor.findMany({ where, orderBy: { [sortBy]: sortOrder }, skip: (page - 1) * limit, take: limit }),
      this.prisma.vendor.count({ where }),
    ]);
    return { items, page, limit, total, pages: Math.ceil(total / limit) };
  }

  async stats(actor: Actor) {
    const { organizationId } = await this.authorize(actor);
    const where: Prisma.VendorWhereInput = { organizationId, archivedAt: null };
    const [total, grouped, categoryGroups] = await Promise.all([
      this.prisma.vendor.count({ where }),
      this.prisma.vendor.groupBy({ by: ['status'], where, _count: { _all: true } }),
      this.prisma.vendor.groupBy({ by: ['category'], where, _count: { _all: true }, orderBy: { category: 'asc' } }),
    ]);
    const counts = Object.fromEntries(grouped.map((entry) => [entry.status, entry._count._all]));
    return { total, active: counts[VendorStatus.ACTIVE] ?? 0, inactive: counts[VendorStatus.INACTIVE] ?? 0, pending: counts[VendorStatus.PENDING] ?? 0, onHold: counts[VendorStatus.ON_HOLD] ?? 0, categories: categoryGroups.map((entry) => ({ category: entry.category, count: entry._count._all })) };
  }

  async get(actor: Actor, id: string) {
    const { organizationId } = await this.authorize(actor);
    const vendor = await this.prisma.vendor.findFirst({ where: { id, organizationId, archivedAt: null } });
    if (!vendor) throw new NotFoundException('Vendor not found');
    const audit = await this.prisma.auditLog.findMany({ where: { organizationId, entityType: 'Vendor', entityId: id }, orderBy: { createdAt: 'desc' }, take: 30, select: { id: true, action: true, oldValues: true, newValues: true, createdAt: true, user: { select: { firstName: true, lastName: true } } } });
    return { ...vendor, audit };
  }

  async update(actor: Actor, id: string, dto: UpdateVendorDto) {
    const { organizationId, roleKey } = await this.authorize(actor, true);
    if (dto.rating !== undefined && roleKey !== 'org_admin') throw new ForbiddenException('Only organization administrators may set vendor ratings');
    const old = await this.prisma.vendor.findFirst({ where: { id, organizationId, archivedAt: null } });
    if (!old) throw new NotFoundException('Vendor not found');
    if (dto.vendorName !== undefined || dto.category !== undefined) {
      const duplicate = await this.prisma.vendor.findFirst({
        where: {
          organizationId,
          archivedAt: null,
          vendorName: { equals: (dto.vendorName ?? old.vendorName).trim(), mode: 'insensitive' },
          category: { equals: (dto.category ?? old.category).trim(), mode: 'insensitive' },
        },
        select: { id: true },
      });
      if (duplicate && duplicate.id !== id) throw new ConflictException('A vendor with this name and category already exists in your organization');
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const data: Prisma.VendorUncheckedUpdateManyInput = { ...dto, ...(dto.email !== undefined ? { email: dto.email?.trim().toLowerCase() || null } : {}), updatedById: actor.sub };
        const result = await tx.vendor.updateMany({ where: { id, organizationId, archivedAt: null }, data });
        if (result.count !== 1) throw new NotFoundException('Vendor not found');
        const updated = await tx.vendor.findFirst({ where: { id, organizationId, archivedAt: null } });
        if (!updated) throw new NotFoundException('Vendor not found');
        await tx.auditLog.create({ data: { organizationId, userId: actor.sub, action: 'vendor.update', entityType: 'Vendor', entityId: id, oldValues: { changedFields: Object.keys(dto), vendorName: old.vendorName, category: old.category, status: old.status }, newValues: { changedFields: Object.keys(dto), vendorName: updated.vendorName, category: updated.category, status: updated.status } } });
        return updated;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException('A vendor with matching unique details already exists in your organization');
      throw error;
    }
  }

  async changeStatus(actor: Actor, id: string, status: VendorStatus) {
    return this.update(actor, id, { status });
  }

  async archive(actor: Actor, id: string) {
    const { organizationId } = await this.authorize(actor, true);
    const old = await this.prisma.vendor.findFirst({ where: { id, organizationId, archivedAt: null } });
    if (!old) throw new NotFoundException('Vendor not found');
    await this.prisma.$transaction(async (tx) => {
      const result = await tx.vendor.updateMany({ where: { id, organizationId, archivedAt: null }, data: { status: VendorStatus.INACTIVE, archivedAt: new Date(), updatedById: actor.sub } });
      if (result.count !== 1) throw new NotFoundException('Vendor not found');
      await tx.auditLog.create({ data: { organizationId, userId: actor.sub, action: 'vendor.archive', entityType: 'Vendor', entityId: id, oldValues: { status: old.status }, newValues: { status: VendorStatus.INACTIVE, archived: true } } });
    });
    return { archived: true };
  }

  async exportCsv(actor: Actor, query: VendorFilter) {
    const { organizationId } = await this.authorize(actor);
    if (query.from && query.to && new Date(query.from) > new Date(query.to)) throw new BadRequestException('The start date must not be after the end date');
    const rows = await this.prisma.vendor.findMany({ where: this.filter(organizationId, query), orderBy: { vendorName: 'asc' } });
    const cell = (value: unknown) => {
      let text = value == null ? '' : String(value);
      if (/^[\s]*[=+\-@]/.test(text)) text = `'${text}`;
      return `"${text.replace(/"/g, '""')}"`;
    };
    const header = ['Vendor', 'Category', 'Contact Person', 'Email', 'Phone', 'Address', 'Description', 'Notes', 'Status', 'Rating', 'Created At'];
    const lines = rows.map((row) => [row.vendorName, row.category, row.contactPerson, row.email, row.phone, row.address, row.description, row.notes, row.status, row.rating, row.createdAt.toISOString()].map(cell).join(','));
    return [header.map(cell).join(','), ...lines].join('\r\n');
  }
}
