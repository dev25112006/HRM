import { NotificationsGateway } from './notifications.gateway';

describe('NotificationsGateway', () => {
  let gateway: NotificationsGateway;
  const auth = { verifyAccessToken: jest.fn() } as any;
  const prisma = { session: { findFirst: jest.fn() }, organizationMembership: { findFirst: jest.fn() } } as any;
  const client = () => ({
    id: 'socket-1',
    handshake: { auth: { accessToken: 'token' }, headers: {} },
    data: {}, join: jest.fn().mockResolvedValue(undefined), disconnect: jest.fn(),
  } as any);
  beforeEach(() => { jest.clearAllMocks(); gateway = new NotificationsGateway(auth, prisma); });
  it('authenticates from a valid session and server-resolved active membership', async () => {
    auth.verifyAccessToken.mockReturnValue({ sub: 'user-1', orgId: 'org-1', sid: 'session-1' });
    prisma.session.findFirst.mockResolvedValue({ id: 'session-1' }); prisma.organizationMembership.findFirst.mockResolvedValue({ id: 'membership-1' });
    const socket = client();
    await gateway.handleConnection(socket);
    expect(socket.join).toHaveBeenCalledWith('membership:org-1:user-1');
    expect(socket.join).toHaveBeenCalledWith('session:session-1');
    gateway.handleDisconnect(socket);
  });
  it('disconnects blocked or cross-tenant identities before joining any room', async () => {
    auth.verifyAccessToken.mockReturnValue({ sub: 'user-1', orgId: 'org-a', sid: 'session-a' });
    prisma.session.findFirst.mockResolvedValue({ id: 'session-a' }); prisma.organizationMembership.findFirst.mockResolvedValue(null);
    const socket = client();
    await gateway.handleConnection(socket);
    expect(socket.disconnect).toHaveBeenCalledWith(true);
    expect(socket.join).not.toHaveBeenCalled();
  });
});
