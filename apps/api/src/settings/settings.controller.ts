import {
  Body,
  Delete,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  ParseUUIDPipe,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';

import { SettingsService } from './settings.service';
import { PlatformSettingsDto } from './platform-settings.dto';
import { OrganizationSettingsDto } from './organization-settings.dto';
import { PersonalSettingsDto } from './personal-settings.dto';
import { UpdateRolePermissionsDto } from './role-permissions.dto';
import { IsString, Matches, MinLength } from 'class-validator';

class ChangePasswordDto {
  @IsString() currentPassword!: string;
  @IsString() @MinLength(12) @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).+$/, { message: 'New password must include lower-case, upper-case, number, and symbol characters' }) newPassword!: string;
}

interface AuthenticatedRequest extends Request {
  user?: {
    sub?: string;
    userId?: string;
    id?: string;
    orgId?: string | null;
    role?: string | null;
    sid?: string;
  };
}

@Controller('settings')
export class SettingsController {
  constructor(
    private readonly settingsService: SettingsService,
  ) {}

  private getUserId(req: AuthenticatedRequest): string {
    const userId = req.user?.sub ?? req.user?.userId ?? req.user?.id;

    if (!userId) {
      throw new ForbiddenException('User ID required');
    }

    return userId;
  }

  @Get('platform')
  async getPlatformSettings(@Req() req: AuthenticatedRequest) {
    return this.settingsService.getPlatformSettings(req.user?.role ?? null, this.getUserId(req));
  }

  @Patch('platform')
  async updatePlatformSettings(
    @Body() dto: PlatformSettingsDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.settingsService.updatePlatformSettings(req.user?.role ?? null, this.getUserId(req), dto);
  }

  @Get('organization')
  async getOrganizationSettings(
    @Req() req: AuthenticatedRequest,
  ) {
    const userId = this.getUserId(req);
    const organizationId = req.user?.orgId;

    if (!organizationId) {
      throw new ForbiddenException('Organization ID required');
    }

    return this.settingsService.getOrganizationSettings(
      organizationId,
      userId,
      req.user?.role ?? null,
    );
  }

  @Patch('organization')
  async updateOrganizationSettings(
    @Body() dto: OrganizationSettingsDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const userId = this.getUserId(req);
    const organizationId = req.user?.orgId;

    if (!organizationId) {
      throw new ForbiddenException('Organization ID required');
    }

    return this.settingsService.updateOrganizationSettings(
      organizationId,
      userId,
      req.user?.role ?? null,
      dto,
    );
  }

  @Get('organization/roles')
  async getOrganizationRoles(@Req() req: AuthenticatedRequest) {
    return this.settingsService.getOrganizationRoles(req.user?.orgId ?? null, this.getUserId(req));
  }

  @Get('organization/permissions')
  async getOrganizationPermissions(@Req() req: AuthenticatedRequest) {
    return this.settingsService.getOrganizationPermissions(req.user?.orgId ?? null, this.getUserId(req));
  }

  @Patch('organization/roles/:roleId/permissions')
  async updateOrganizationRolePermissions(
    @Req() req: AuthenticatedRequest,
    @Param('roleId') roleId: string,
    @Body() dto: UpdateRolePermissionsDto,
  ) {
    return this.settingsService.updateOrganizationRolePermissions(req.user?.orgId ?? null, this.getUserId(req), roleId, dto.permissionKeys);
  }

  @Get('personal')
  async getPersonalSettings(
    @Req() req: AuthenticatedRequest,
  ) {
    return this.settingsService.getPersonalSettings(
      this.getUserId(req),
    );
  }

  @Patch('personal')
  async updatePersonalSettings(
    @Body() dto: PersonalSettingsDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.settingsService.updatePersonalSettings(
      this.getUserId(req),
      dto,
      req.user?.orgId ?? null,
    );
  }

  @Patch('personal/password')
  async changePassword(
    @Body() dto: ChangePasswordDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.settingsService.changePassword(
      this.getUserId(req),
      dto,
      req.user?.sid,
    );
  }

  @Get('personal/sessions')
  listPersonalSessions(@Req() req: AuthenticatedRequest) {
    return this.settingsService.listPersonalSessions(this.getUserId(req), req.user?.sid);
  }

  @Delete('personal/sessions/:sessionId')
  revokePersonalSession(@Req() req: AuthenticatedRequest, @Param('sessionId', ParseUUIDPipe) sessionId: string) {
    return this.settingsService.revokePersonalSession(this.getUserId(req), sessionId);
  }

  @Post('personal/sessions/revoke-others')
  revokeOtherSessions(@Req() req: AuthenticatedRequest) {
    return this.settingsService.revokeOtherSessions(this.getUserId(req), req.user?.sid);
  }
}
