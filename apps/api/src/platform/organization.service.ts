import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class OrganizationService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(params: {
    status?: 'ACTIVE' | 'SUSPENDED' | 'CLOSED';
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const where: any = {};

    if (params.status) where.status = params.status;
    if (params.search) {
      where.OR = [
        { name: { contains: params.search } },
        { slug: { contains: params.search } },
      ];
    }

    const page = params.page || 1;
    const limit = params.limit || 20;

    const [organizations, total] = await this.prisma.$transaction([
      this.prisma.organization.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          memberships: {
            include: { role: { include: { permissions: true } } },
          },
          tenantSubscription: {
          },
        },
      }),
      this.prisma.organization.count({ where }),
    ]);

    return {
      organizations,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  async list(params: any) {
    return this.findAll(params);
  }

  async findOne(id: string) {
    const organization = await this.prisma.organization.findUnique({
      where: { id },
      include: {
        memberships: {
          include: { role: { include: { permissions: true } } },
        },
        tenantSubscription: {},
      },
    });

    if (!organization) throw new NotFoundException('Organization not found');

    return organization;
  }

  async suspend(id: string, reason: string, adminId: string) {
    const organization = await this.prisma.organization.update({
      where: { id },
      data: { status: 'SUSPENDED' },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: adminId,
        action: 'organization.suspended',
        entityType: 'Organization',
        entityId: id,
        newValues: { reason },
      },
    });

    return organization;
  }

  async reactivate(id: string, adminId: string) {
    const organization = await this.prisma.organization.update({
      where: { id },
      data: { status: 'ACTIVE' },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: adminId,
        action: 'organization.reactivated',
        entityType: 'Organization',
        entityId: id,
      },
    });

    return organization;
  }
}