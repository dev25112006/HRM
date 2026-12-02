import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsGateway } from './notifications.gateway';

export type NotificationInput = { organizationId: string; recipientUserId: string; eventKey: string; eventType: string; title: string; message: string; relatedEntityType?: string; relatedEntityId?: string };

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService, private readonly gateway: NotificationsGateway) {}

  async createForRecipients(inputs: NotificationInput[]) {
    if (!inputs.length) return;
    const inserted = await this.prisma.notification.createManyAndReturn({ data: inputs, skipDuplicates: true });
    for (const persisted of inserted) this.gateway.emitToUser(persisted.organizationId, persisted.recipientUserId, persisted);
  }

  list(user: { sub: string; orgId: string | null }) {
    if (!user.orgId) throw new ForbiddenException('Organization membership required');
    return this.prisma.notification.findMany({ where: { organizationId: user.orgId, recipientUserId: user.sub }, orderBy: { createdAt: 'desc' }, take: 100 });
  }

  unreadCount(user: { sub: string; orgId: string | null }) {
    if (!user.orgId) throw new ForbiddenException('Organization membership required');
    return this.prisma.notification.count({ where: { organizationId: user.orgId, recipientUserId: user.sub, readAt: null } }).then((count) => ({ count }));
  }

  async markRead(user: { sub: string; orgId: string | null }, id?: string) {
    if (!user.orgId) throw new ForbiddenException('Organization membership required');
    const result = await this.prisma.notification.updateMany({ where: { organizationId: user.orgId, recipientUserId: user.sub, readAt: null, ...(id ? { id } : {}) }, data: { readAt: new Date() } });
    if (id && result.count === 0) {
      const found = await this.prisma.notification.findFirst({ where: { id, organizationId: user.orgId, recipientUserId: user.sub }, select: { id: true } });
      if (!found) throw new NotFoundException('Notification not found');
    }
    return { updated: result.count };
  }
}
