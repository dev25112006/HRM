import { NotificationsService } from './notifications.service';

describe('NotificationsService', () => {
  const row = { id: 'notification-1', organizationId: 'org-1', recipientUserId: 'user-1', eventKey: 'leave:1:submitted', title: 'New leave request' };
  let prisma: any; let gateway: any; let service: NotificationsService;
  beforeEach(() => {
    prisma = { notification: { createManyAndReturn: jest.fn().mockResolvedValue([row]), findMany: jest.fn().mockResolvedValue([row]), count: jest.fn().mockResolvedValue(1), updateMany: jest.fn().mockResolvedValue({ count: 1 }), findFirst: jest.fn() } };
    gateway = { emitToUser: jest.fn() };
    service = new NotificationsService(prisma, gateway);
  });
  it('persists idempotently before emitting a live event', async () => {
    await service.createForRecipients([{ organizationId: 'org-1', recipientUserId: 'user-1', eventKey: 'leave:1:submitted', eventType: 'LEAVE_SUBMITTED', title: 'New leave request', message: 'An employee submitted a leave request.' }]);
    expect(prisma.notification.createManyAndReturn).toHaveBeenCalledWith(expect.objectContaining({ skipDuplicates: true }));
    expect(prisma.notification.createManyAndReturn.mock.invocationCallOrder[0]).toBeLessThan(gateway.emitToUser.mock.invocationCallOrder[0]);
    expect(gateway.emitToUser).toHaveBeenCalledWith('org-1', 'user-1', row);
  });
  it('does not emit an event for an idempotent duplicate', async () => {
    prisma.notification.createManyAndReturn.mockResolvedValueOnce([]);
    await service.createForRecipients([{ organizationId: 'org-1', recipientUserId: 'user-1', eventKey: 'leave:1:submitted', eventType: 'LEAVE_SUBMITTED', title: 'New leave request', message: 'An employee submitted a leave request.' }]);
    expect(gateway.emitToUser).not.toHaveBeenCalled();
  });
  it('scopes history and unread state to the authenticated user and organization', async () => {
    await service.list({ sub: 'user-1', orgId: 'org-1' });
    expect(prisma.notification.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { organizationId: 'org-1', recipientUserId: 'user-1' } }));
    await expect(service.unreadCount({ sub: 'user-1', orgId: 'org-1' })).resolves.toEqual({ count: 1 });
    await service.markRead({ sub: 'user-1', orgId: 'org-1' }, 'notification-1');
    expect(prisma.notification.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ organizationId: 'org-1', recipientUserId: 'user-1' }) }));
  });
});
