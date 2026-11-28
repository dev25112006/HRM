
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(params: { page?: number; limit?: number }) {
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.max(1, params.limit ?? 20);

    const [users, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { platformRole: true },
      }),
      this.prisma.user.count(),
    ]);

    return {
      users,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: { platformRole: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async create(params: {
    email: string;
    firstName: string;
    lastName: string;
    roleKey: string;
    organizationId?: string;
  }) {
    return this.prisma.user.create({
      data: {
        email: params.email,
        firstName: params.firstName,
        lastName: params.lastName,
        isActive: true,
        platformRoleId: params.roleKey,
        ...(params.organizationId && {
          organization: {
            connect: { id: params.organizationId },
          },
        }),
      },
    });
  }

  async update(
    id: string,
    params: { isActive?: boolean; roleKey?: string },
  ) {
    const data: {
      isActive?: boolean;
      platformRoleId?: string;
    } = {};

    if (params.isActive !== undefined) {
      data.isActive = params.isActive;
    }

    if (params.roleKey) {
      data.platformRoleId = params.roleKey;
    }

    return this.prisma.user.update({
      where: { id },
      data,
    });
  }
}
