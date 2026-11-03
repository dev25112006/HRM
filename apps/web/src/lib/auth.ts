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
  organization: OrganizationRef;
  permissions: string[];
};

export interface MeResponse {
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    avatarUrl?: string | null;
  };
  organization: { id: string; name: string; slug: string };
  role: string | null;
  permissions: string[];
}

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function mapMe(body: unknown): AuthUser {
  if (!isRecord(body)) {
    throw new AuthError('Malformed /auth/me response');
  }
  const user = isRecord(body.user) ? body.user : {};
  const org = isRecord(body.organization) ? body.organization : {};
  return {
    id: String(user.id ?? ''),
    email: String(user.email ?? ''),
    firstName: String(user.firstName ?? ''),
    lastName: String(user.lastName ?? ''),
    avatarUrl: (user.avatarUrl as string | null | undefined) ?? null,
    role: body.role == null ? null : String(body.role),
    organization: {
      id: String(org.id ?? ''),
      name: String(org.name ?? 'Unknown'),
      slug: String(org.slug ?? ''),
    },
    permissions: Array.isArray(body.permissions) ? body.permissions.map(String) : [],
  };
}

export async function login(email: string, password: string): Promise<AuthUser> {
  const res = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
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
  return mapMe(body);
}

export async function logout(): Promise<void> {
  await fetch(`${API_BASE_URL}/auth/logout`, { method: 'POST', credentials: 'include' });
}

export async function fetchMe(): Promise<AuthUser> {
  const res = await apiFetch('/auth/me');
  if (!res.ok) {
    throw new AuthError('Unauthenticated');
  }
  const body: MeResponse = (await res.json()) as MeResponse;
  return mapMe(body);
}

