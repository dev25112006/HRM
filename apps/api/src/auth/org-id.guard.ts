import { CanActivate, ExecutionContext, Injectable, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

@Injectable()
export class OrganizationIdGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const targetOrgId = request.params.orgId || request.body.orgId;

    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    // Platform admins have global access - can skip org check
    if (user.role === 'platform_admin') {
      return true;
    }

    // Organization members must match
    if (user.orgId && user.orgId === targetOrgId) {
      return true;
    }

    // If no orgId in user and no match, deny
    throw new ForbiddenException(
      `Organization access denied. User org: ${user.orgId}, Target: ${targetOrgId}`,
    );
  }
}
