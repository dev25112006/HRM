import { apiFetch } from '@/lib/http';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, '') ?? 'http://localhost:4000';

export type OrganizationRef = { id: string; name: string; slug: string };
export type AuthUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  avatarUrl?: string | null;
  role: string | null;
  organization: OrganizationRef | null;
  permissions: string[];
  planModules?: string[] | null;
  mustChangePassword: boolean;
};

export type DemoRoleKey =
  | 'platform_admin'
  | 'org_admin'
  | 'hr_manager'
  | 'employee';

export interface MeResponse {
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    avatarUrl?: string | null;
  };
  organization: { id: string; name: string; slug: string } | null;
  role: string | null;
  permissions: string[];
  planModules?: string[] | null;
  mustChangePassword?: boolean;
}

export class AuthError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = 'AuthError';
  }
}

// Keep session discovery fast while moving between protected client routes.
// The API still revalidates session, membership, and permissions on every call.
const ME_CACHE_TTL_MS = 15_000;
let cachedMe: { user: AuthUser; expiresAt: number } | null = null;
let meRequest: Promise<AuthUser> | null = null;
let meCacheGeneration = 0;

function cacheAuthUser(user: AuthUser, generation = meCacheGeneration): AuthUser {
  if (generation === meCacheGeneration) cachedMe = { user, expiresAt: Date.now() + ME_CACHE_TTL_MS };
  return user;
}

function clearMeCache() {
  meCacheGeneration += 1;
  cachedMe = null;
  meRequest = null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function mapMe(body: unknown): AuthUser {
  if (!isRecord(body)) {
    throw new AuthError('Malformed /auth/me response');
  }
  const user = isRecord(body.user) ? body.user : {};
  const org = isRecord(body.organization) ? body.organization : null;
  return {
    id: String(user.id ?? ''),
    email: String(user.email ?? ''),
    firstName: String(user.firstName ?? ''),
    lastName: String(user.lastName ?? ''),
    avatarUrl: (user.avatarUrl as string | null | undefined) ?? null,
    role: body.role == null ? null : String(body.role),
    organization: org
      ? {
          id: String(org.id ?? ''),
          name: String(org.name ?? 'Unknown'),
          slug: String(org.slug ?? ''),
        }
      : null,
    permissions: Array.isArray(body.permissions) ? body.permissions.map(String) : [],
    planModules: Array.isArray(body.planModules) ? body.planModules.map(String) : null,
    mustChangePassword: body.mustChangePassword === true,
  };
}

export async function login(email: string, password: string, rememberMe = true): Promise<AuthUser> {
  // A prior account may be active in this browser. End it before asking the
  // server to issue the next role's session, so old cookies cannot win a race.
  await logout();
  const res = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, rememberMe }),
  });
  if (!res.ok) {
    let msg = 'Login failed';
    try {
      const b: unknown = await res.json();
      if (isRecord(b)) {
        msg = String(b.message ?? b.error ?? msg);
      }
    } catch {}
    throw new AuthError(Array.isArray(msg) ? msg.join(', ') : msg);
  }
  const body: MeResponse = (await res.json()) as MeResponse;
  return cacheAuthUser(mapMe(body));
}

export async function requestPasswordReset(email: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/auth/password/forgot`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  if (!res.ok) {
    let message = 'Unable to submit the password reset request.';
    try {
      const body: unknown = await res.json();
      if (isRecord(body)) message = String(body.message ?? body.error ?? message);
    } catch { /* Keep the safe fallback for a non-JSON error. */ }
    throw new AuthError(Array.isArray(message) ? message.join(', ') : message);
  }
}

export async function resetPassword(token: string, password: string, confirmPassword: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/auth/password/reset`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, password, confirmPassword }),
  });
  if (!res.ok) {
    let message = 'This password reset link is invalid or expired.';
    try {
      const body: unknown = await res.json();
      if (isRecord(body)) message = String(body.message ?? body.error ?? message);
    } catch { /* Keep the safe fallback for a non-JSON error. */ }
    throw new AuthError(Array.isArray(message) ? message.join(', ') : message);
  }
}

export async function changeFirstLoginPassword(currentPassword: string, password: string, confirmPassword: string): Promise<void> {
  const response = await apiFetch('/auth/password/change-first-login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ currentPassword, password, confirmPassword }) });
  if (!response.ok) {
    let message = 'Unable to change the temporary password.';
    try { const body: unknown = await response.json(); if (isRecord(body)) message = String(body.message ?? body.error ?? message); } catch { /* Use the safe fallback. */ }
    throw new AuthError(Array.isArray(message) ? message.join(', ') : message);
  }
  clearMeCache();
}

export async function demoLogin(role: DemoRoleKey): Promise<AuthUser> {
  clearMeCache();
  const res = await apiFetch('/auth/demo-login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role }),
  });
  if (!res.ok) {
    let message = 'Demo login failed';
    try {
      const body: unknown = await res.json();
      if (isRecord(body)) message = String(body.message ?? body.error ?? message);
    } catch {
      // Keep the endpoint-specific fallback when an error body is not JSON.
    }
    throw new AuthError(Array.isArray(message) ? message.join(', ') : message);
  }
  const body: MeResponse = (await res.json()) as MeResponse;
  return cacheAuthUser(mapMe(body));
}

export async function logout(): Promise<void> {
  clearMeCache();
  await fetch(`${API_BASE_URL}/auth/logout`, { method: 'POST', credentials: 'include' });
}

export async function fetchMe(): Promise<AuthUser> {
  if (cachedMe && cachedMe.expiresAt > Date.now()) return cachedMe.user;
  if (!meRequest) {
    const generation = meCacheGeneration;
    const pending = (async () => {
      const res = await apiFetch('/auth/me');
      if (!res.ok) {
        const message = res.status === 403 ? 'The signed-in account is not authorized for this route.' : res.status === 401 ? 'Unauthenticated' : `Unable to verify the session (HTTP ${res.status}).`;
        throw new AuthError(message, res.status);
      }
      const body: MeResponse = (await res.json()) as MeResponse;
      return cacheAuthUser(mapMe(body), generation);
    })();
    meRequest = pending;
  }
  const pending = meRequest;
  try {
    return await pending;
  } finally {
    if (meRequest === pending) meRequest = null;
  }
}
