import { Logger } from '@nestjs/common';
import { OnGatewayConnection, OnGatewayDisconnect, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { AuthService } from '../auth/auth.service';
import { PrismaService } from '../prisma/prisma.service';

@WebSocketGateway({ namespace: '/notifications', cors: { origin: (process.env.CORS_ORIGIN ?? 'http://localhost:3000').split(',').map((value) => value.trim()), credentials: true } })
export class NotificationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server!: Server;
  private readonly logger = new Logger(NotificationsGateway.name);
  private readonly validationTimers = new Map<string, NodeJS.Timeout>();

  constructor(private readonly auth: AuthService, private readonly prisma: PrismaService) {}

  async handleConnection(client: Socket) {
    try {
      const authToken = client.handshake.auth?.accessToken;
      const cookie = client.handshake.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith('access_token='));
      const token = typeof authToken === 'string' ? authToken : cookie ? decodeURIComponent(cookie.slice('access_token='.length)) : undefined;
      const payload = token ? this.auth.verifyAccessToken(token) : null;
      if (!payload?.sid || !payload.orgId) return client.disconnect(true);
      const session = await this.prisma.session.findFirst({ where: { id: payload.sid, userId: payload.sub, organizationId: payload.orgId, revokedAt: null, expiresAt: { gt: new Date() } }, select: { id: true } });
      const membership = await this.prisma.organizationMembership.findFirst({ where: { userId: payload.sub, organizationId: payload.orgId, isActive: true, accountAccessStatus: 'ACTIVE', organization: { status: 'ACTIVE' } }, select: { id: true } });
      if (!session || !membership) return client.disconnect(true);
      client.data.identity = { userId: payload.sub, organizationId: payload.orgId, sessionId: payload.sid };
      await client.join(`membership:${payload.orgId}:${payload.sub}`);
      await client.join(`session:${payload.sid}`);
      const timer = setInterval(() => { void this.validateConnectedSession(client).catch(() => client.disconnect(true)); }, 15000);
      timer.unref?.();
      this.validationTimers.set(client.id, timer);
    } catch {
      this.logger.warn('Rejected unauthenticated notification socket connection');
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    const timer = this.validationTimers.get(client.id);
    if (timer) clearInterval(timer);
    this.validationTimers.delete(client.id);
  }

  private async validateConnectedSession(client: Socket) {
    const identity = client.data.identity as { userId?: string; organizationId?: string; sessionId?: string } | undefined;
    if (!identity?.userId || !identity.organizationId || !identity.sessionId) return client.disconnect(true);
    const [session, membership] = await Promise.all([
      this.prisma.session.findFirst({ where: { id: identity.sessionId, userId: identity.userId, organizationId: identity.organizationId, revokedAt: null, expiresAt: { gt: new Date() } }, select: { id: true } }),
      this.prisma.organizationMembership.findFirst({ where: { userId: identity.userId, organizationId: identity.organizationId, isActive: true, accountAccessStatus: 'ACTIVE', organization: { status: 'ACTIVE' } }, select: { id: true } }),
    ]);
    if (!session || !membership) client.disconnect(true);
  }

  emitToUser(organizationId: string, userId: string, notification: unknown) {
    this.server?.to(`membership:${organizationId}:${userId}`).emit('notification', notification);
  }

  disconnectMembership(organizationId: string, userId: string) {
    this.server?.in(`membership:${organizationId}:${userId}`).disconnectSockets(true);
  }
}
