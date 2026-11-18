import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class InvitationsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(params: {
    email: string;
    roleKey: string;
    invitedById: string;
    organizationId?: string;
    expiresAt?: Date;
  }) {
    return {
      id: `invite-${Date.now()}`,
      email: params.email,
      roleKey: params.roleKey,
      status: 'PENDING',
      invitedById: params.invitedById,
      organizationId: params.organizationId,
      expiresAt: params.expiresAt || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdAt: new Date(),
    };
  }

  async accept(inviteId: string, userId: string) {
    return { id: inviteId, status: 'ACCEPTED', acceptedAt: new Date() };
  }

  async revoke(inviteId: string, adminId: string) {
    await this.prisma.auditLog.create({
      data: {
        userId: adminId,
        action: 'invitation.revoked',
        entityType: 'Invitation',
        entityId: inviteId,
      },
    });
    return { id: inviteId, status: 'REVOKED' };
  }
}