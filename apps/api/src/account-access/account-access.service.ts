import { ForbiddenException, Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { AccountAccessAction, AccountAccessStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationsGateway } from '../notifications/notifications.gateway';

type Actor = { sub: string; orgId: string | null; role: string | null };

@Injectable()
export class AccountAccessService {
  constructor(private readonly prisma: PrismaService, private readonly notifications: NotificationsService, private readonly gateway: NotificationsGateway) {}
  private scope(actor: Actor) {
    if (!actor.orgId || !['org_admin', 'hr_manager'].includes(actor.role ?? '')) throw new ForbiddenException('Account access administration is not available to this role');
    return actor.orgId;
  }

  async list(actor: Actor) {
    const organizationId = this.scope(actor);
    return this.prisma.organizationMembership.findMany({
      where: { organizationId, isActive: true, role: { key: actor.role === 'hr_manager' ? 'employee' : { in: ['hr_manager', 'employee'] } } },
      orderBy: [{ role: { key: 'asc' } }, { user: { lastName: 'asc' } }],
      select: { userId: true, accountAccessStatus: true, blockedAt: true, blockingReason: true, blockedBy: { select: { firstName: true, lastName: true } }, role: { select: { key: true, name: true } }, user: { select: { firstName: true, lastName: true, email: true, employeeProfiles: { where: { organizationId }, select: { id: true, employeeId: true, employmentRecords: { orderBy: { effectiveFrom: 'desc' }, select: { employmentStatus: true }, take: 1 } } } } } },
    });
  }

  history(actor: Actor, targetUserId?: string) {
    const organizationId = this.scope(actor);
    return this.prisma.accountAccessHistory.findMany({ where: { organizationId, ...(targetUserId ? { targetUserId } : {}) }, orderBy: { createdAt: 'desc' }, take: 250, include: { actorUser: { select: { firstName: true, lastName: true } }, targetUser: { select: { firstName: true, lastName: true, email: true } } } });
  }

  async setBlocked(actor: Actor, targetUserId: string, action: AccountAccessAction, reason?: string) {
    const organizationId = this.scope(actor);
    if (targetUserId === actor.sub) throw new ForbiddenException('You cannot change your own account access');
    const membership = await this.prisma.organizationMembership.findFirst({ where: { userId: targetUserId, organizationId, isActive: true }, include: { role: true, user: { select: { firstName: true, lastName: true } } } });
    if (!membership) throw new NotFoundException('Account not found in this organization');
    const targetRole = membership.role?.key;
    if (targetRole === 'org_admin' || (actor.role === 'hr_manager' && targetRole !== 'employee') || !['employee', 'hr_manager'].includes(targetRole ?? '')) throw new ForbiddenException('You cannot change this account access');
    if (action === AccountAccessAction.BLOCK && (!reason || reason.trim().length < 3)) throw new ConflictException('A reason is required to block an account');
    if (membership.accountAccessStatus === (action === AccountAccessAction.BLOCK ? AccountAccessStatus.BLOCKED : AccountAccessStatus.ACTIVE)) return { changed: false, status: membership.accountAccessStatus };

    const history = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.organizationMembership.updateMany({ where: { id: membership.id, accountAccessStatus: membership.accountAccessStatus }, data: action === AccountAccessAction.BLOCK ? { accountAccessStatus: AccountAccessStatus.BLOCKED, blockedAt: new Date(), blockedById: actor.sub, blockingReason: reason!.trim() } : { accountAccessStatus: AccountAccessStatus.ACTIVE, blockedAt: null, blockedById: null, blockingReason: null } });
      if (updated.count !== 1) throw new ConflictException('Account access changed concurrently. Refresh and retry.');
      const entry = await tx.accountAccessHistory.create({ data: { organizationId, targetUserId, actorUserId: actor.sub, action, reason: action === AccountAccessAction.BLOCK ? reason!.trim() : null } });
      await tx.auditLog.create({ data: { userId: actor.sub, organizationId, action: `account_access.${action.toLowerCase()}`, entityType: 'OrganizationMembership', entityId: membership.id, newValues: { targetUserId, reason: action === AccountAccessAction.BLOCK ? reason!.trim() : null } as Prisma.InputJsonValue } });
      if (action === AccountAccessAction.BLOCK) await tx.session.updateMany({ where: { userId: targetUserId, organizationId, revokedAt: null }, data: { revokedAt: new Date() } });
      return entry;
    });

    if (action === AccountAccessAction.BLOCK) this.gateway.disconnectMembership(organizationId, targetUserId);
    const recipients = await this.prisma.organizationMembership.findMany({ where: { organizationId, isActive: true, accountAccessStatus: 'ACTIVE', userId: { notIn: [actor.sub, targetUserId] }, role: { key: { in: ['org_admin', 'hr_manager'] } } }, select: { userId: true } });
    await this.notifications.createForRecipients(recipients.map(({ userId }) => ({ organizationId, recipientUserId: userId, eventKey: `account-access:${history.id}:${action}`, eventType: `ACCOUNT_${action}`, title: `Employee account ${action === AccountAccessAction.BLOCK ? 'blocked' : 'unblocked'}`, message: `${membership.user.firstName} ${membership.user.lastName}'s organization access was ${action === AccountAccessAction.BLOCK ? 'blocked' : 'restored'}.`, relatedEntityType: 'OrganizationMembership', relatedEntityId: membership.id })));
    return { changed: true, status: action === AccountAccessAction.BLOCK ? AccountAccessStatus.BLOCKED : AccountAccessStatus.ACTIVE };
  }
}
