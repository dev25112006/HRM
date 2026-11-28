import { ExecutionContext, UnauthorizedException, ServiceUnavailableException } from '@nestjs/common';
import { ProvisioningServiceGuard } from './provisioning.guard';

function context(token?: string): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ headers: { authorization: token ? `Bearer ${token}` : undefined } }) }),
  } as unknown as ExecutionContext;
}

describe('ProvisioningServiceGuard', () => {
  const guard = new ProvisioningServiceGuard();
  const previous = process.env.PROVISIONING_SERVICE_TOKEN;
  afterEach(() => {
    if (previous === undefined) delete process.env.PROVISIONING_SERVICE_TOKEN;
    else process.env.PROVISIONING_SERVICE_TOKEN = previous;
  });

  it('accepts the configured server credential', () => {
    process.env.PROVISIONING_SERVICE_TOKEN = 'a'.repeat(48);
    expect(guard.canActivate(context('a'.repeat(48)))).toBe(true);
  });

  it('rejects invalid credentials', () => {
    process.env.PROVISIONING_SERVICE_TOKEN = 'a'.repeat(48);
    expect(() => guard.canActivate(context('b'.repeat(48)))).toThrow(UnauthorizedException);
  });

  it('fails closed when no strong credential is configured', () => {
    delete process.env.PROVISIONING_SERVICE_TOKEN;
    expect(() => guard.canActivate(context('a'.repeat(48)))).toThrow(ServiceUnavailableException);
  });
});

