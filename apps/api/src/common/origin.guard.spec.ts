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

  it('allows requests without an Origin or Referer header', () => {
    const guard = new OriginGuard();
    expect(guard.canActivate(createContext('POST', {}))).toBe(true);
  });
});