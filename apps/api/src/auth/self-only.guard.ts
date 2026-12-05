import { CanActivate, ExecutionContext, Injectable, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

@Injectable()
export class SelfOnlyGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    // Only employees can access self-only endpoints
    if (user.role !== 'employee') {
      throw new ForbiddenException(
        'Self-service endpoints are restricted to employees only',
      );
    }

    // Identity must be resolved from session (user.id from JWT),
    // never from request parameters or body - enforced by service layer
    // This guard ensures only employee role can reach these endpoints

    return true;
  }
}
