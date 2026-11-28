import {
  Controller,
  Post,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../auth/roles.decorator';
import { InvitationsService } from './invitations.service';
import { RolesGuard } from '../auth/roles.guard';

@Controller('invitations')
@UseGuards(RolesGuard)
@Roles('platform_admin')
export class InvitationsController {
  constructor(private readonly invitationsService: InvitationsService) {}

  @Post()
  create(@Body() body: {
    email: string;
    roleKey: string;
    invitedById: string;
    organizationId?: string;
  }) {
    return this.invitationsService.create(body);
  }

  @Post(':id/accept')
  accept(@Param('id') inviteId: string, @Body() body: { userId: string }) {
    return this.invitationsService.accept(inviteId, body.userId);
  }

  @Post(':id/revoke')
  revoke(@Param('id') inviteId: string, @Body() body: { adminId: string }) {
    return this.invitationsService.revoke(inviteId, body.adminId);
  }
}