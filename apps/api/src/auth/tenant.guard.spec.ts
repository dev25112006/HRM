import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { TenantGuard } from './tenant.guard';

describe('TenantGuard platform commerce routes', () => {
  const guard = new TenantGuard({ getAllAndOverride: () => false } as unknown as Reflector);
  const activate = (path: string, user: unknown) => {
    const context = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({ getRequest: () => ({ path, user }) }),
    } as unknown as ExecutionContext;
    return guard.canActivate(context);
  };

  it('lets a platform admin reach the price endpoint permission guard', () => {
    expect(activate('/api/v1/admin/plans/plan-1/prices', { role: 'platform_admin', orgId: null })).toBe(true);
  });

  it.each(['org_admin', 'hr_manager', 'employee'])('denies %s on platform commerce routes', (role) => {
    expect(activate('/api/v1/admin/plans/plan-1/prices', { role, orgId: 'org-1' })).toBe(false);
  });

  it('does not route an unscoped non-platform user into platform commerce guards', () => {
    expect(activate('/api/v1/admin/plans/plan-1/prices', { role: 'employee', orgId: null })).toBe(false);
  });
});
