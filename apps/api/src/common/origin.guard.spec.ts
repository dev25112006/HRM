import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { OriginGuard } from './origin.guard';

describe('OriginGuard', () => {
  function createContext(method: string, headers: Record<string, string> = {}): ExecutionContext {
    const request = { method, headers };
    return {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
  }

  beforeEach(() => {
    process.env.CORS_ORIGIN = 'http://localhost:3000';
  });

  it('allows GET requests', () => {
    const guard = new OriginGuard();
    expect(guard.canActivate(createContext('GET', { origin: 'http://evil.example' }))).toBe(true);
  });

  it('allows state-changing requests from an allowed origin', () => {
    const guard = new OriginGuard();
    expect(
      guard.canActivate(createContext('POST', { origin: 'http://localhost:3000' })),
    ).toBe(true);
  });

  it('rejects state-changing requests from a disallowed origin', () => {
    const guard = new OriginGuard();
    expect(() =>
      guard.canActivate(createContext('POST', { origin: 'http://evil.example' })),
    ).toThrow(ForbiddenException);
  });

  it('does not let an allowed Referer override a present untrusted Origin', () => {
    const guard = new OriginGuard();
    expect(() => guard.canActivate(createContext('PATCH', {
      origin: 'https://attacker.example',
      referer: 'http://localhost:3000/account',
      cookie: 'access_token=opaque',
    }))).toThrow(ForbiddenException);
  });

  it('requires a trusted Origin or Referer for refresh-cookie state changes', () => {
    const guard = new OriginGuard();
    expect(() => guard.canActivate(createContext('POST', { cookie: 'refresh_token=opaque' }))).toThrow(ForbiddenException);
  });

  it('allows non-cookie server-to-server requests without an Origin or Referer header', () => {
    const guard = new OriginGuard();
    expect(guard.canActivate(createContext('POST', {}))).toBe(true);
  });

  it('rejects cookie-authenticated state changes without an Origin or Referer header', () => {
    const guard = new OriginGuard();
    expect(() =>
      guard.canActivate(createContext('POST', { cookie: 'access_token=opaque' })),
    ).toThrow(ForbiddenException);
  });

  it('allows safe reads with cookies and no Origin or Referer header', () => {
    const guard = new OriginGuard();
    expect(guard.canActivate(createContext('GET', { cookie: 'access_token=opaque' }))).toBe(true);
  });
});
