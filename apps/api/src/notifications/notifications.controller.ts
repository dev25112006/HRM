import { Controller, Get, Patch, Param, Req } from '@nestjs/common';
import { AuthenticatedRequest } from '../auth/auth.types';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}
  @Get() list(@Req() req: AuthenticatedRequest) { return this.service.list(req.user!); }
  @Get('unread-count') unread(@Req() req: AuthenticatedRequest) { return this.service.unreadCount(req.user!); }
  @Patch('read-all') readAll(@Req() req: AuthenticatedRequest) { return this.service.markRead(req.user!); }
  @Patch(':id/read') read(@Req() req: AuthenticatedRequest, @Param('id') id: string) { return this.service.markRead(req.user!, id); }
}
