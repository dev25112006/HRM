import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AccountAccessAction, AccountAccessStatus } from '@prisma/client';
import { AccountAccessService } from './account-access.service';

describe('AccountAccessService', () => {
  let service: AccountAccessService;
  let prisma: any;
  let notifications: any;
  let gateway: any;
  const actor = { sub: 'admin-1', orgId: 'org-1', role: 'org_admin' };
  const target = { id: 'membership-1', userId: 'emp-1', organizationId: 'org-1', isActive: true, accountAccessStatus: AccountAccessStatus.ACTIVE, role: { key: 'employee' }, user: { firstName: 'Jamie', lastName: 'Lee' } };

  beforeEach(() => {
    const tx = {
      organizationMembership: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      accountAccessHistory: { create: jest.fn().mockResolvedValue({ id: 'history-1' }) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
      session: { updateMany: jest.fn().mockResolvedValue({ count: 2 }) },
    };
    prisma = {
      $transaction: jest.fn(async (work: any) => work(tx)),
      organizationMembership: { findFirst: jest.fn().mockResolvedValue(target), findMany: jest.fn().mockResolvedValue([{ userId: 'admin-2' }]) },
    };
    notifications = { createForRecipients: jest.fn().mockResolvedValue(undefined) };
    gateway = { disconnectMembership: jest.fn() };
    service = new AccountAccessService(prisma, notifications, gateway);
  });

  it('allows an organization admin to block an employee, revoke sessions and retain history', async () => {
    await expect(service.setBlocked(actor, 'emp-1', AccountAccessAction.BLOCK, 'Policy review')).resolves.toMatchObject({ changed: true, status: 'BLOCKED' });
    expect(prisma.$transaction).toHaveBeenCalled();
    expect(gateway.disconnectMembership).toHaveBeenCalledWith('org-1', 'emp-1');
    expect(notifications.createForRecipients).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ eventType: 'ACCOUNT_BLOCK' })]));
  });

  it('allows HR managers to block employees but not HR managers or admins', async () => {
    const hrActor = { ...actor, role: 'hr_manager' };
    await expect(service.setBlocked(hrActor, 'emp-1', AccountAccessAction.BLOCK, 'Policy review')).resolves.toMatchObject({ changed: true });
    prisma.organizationMembership.findFirst.mockResolvedValue({ ...target, role: { key: 'hr_manager' } });
    await expect(service.setBlocked(hrActor, 'hr-1', AccountAccessAction.BLOCK, 'Policy review')).rejects.toBeInstanceOf(ForbiddenException);
    prisma.organizationMembership.findFirst.mockResolvedValue({ ...target, role: { key: 'org_admin' } });
    await expect(service.setBlocked(hrActor, 'admin-2', AccountAccessAction.BLOCK, 'Policy review')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects self changes, employee administration, and cross-tenant target ids', async () => {
    await expect(service.setBlocked(actor, actor.sub, AccountAccessAction.BLOCK, 'Policy review')).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.list({ ...actor, role: 'employee' })).rejects.toBeInstanceOf(ForbiddenException);
    prisma.organizationMembership.findFirst.mockResolvedValue(null);
    await expect(service.setBlocked(actor, 'foreign-user', AccountAccessAction.BLOCK, 'Policy review')).rejects.toBeInstanceOf(NotFoundException);
  });
});
