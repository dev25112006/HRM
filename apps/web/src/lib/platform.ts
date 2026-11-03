import { apiFetch } from '@/lib/http';

export type PlatformUser = { id: string; email: string; firstName: string; lastName: string; platformPermissions: string[] };
export type PlatformOrganization = { id: string; name: string; slug: string; status: 'ACTIVE' | 'SUSPENDED' | 'CLOSED'; createdAt: string; updatedAt: string; _count?: { memberships: number; employeeProfiles: number } };
export type PlatformOverview = { totalOrganizations: number; activeOrganizations: number; suspendedOrganizations: number; pendingDemoRequests: number; activeSubscriptions: number; availablePlans: number; recentOrganizations: PlatformOrganization[]; recentDemoRequests: PlatformDemoRequest[]; recentActivities: PlatformAuditLog[] };
export type PlatformInvitation = { id: string; organizationId: string; email: string; roleId?: string | null; status: string; expiresAt: string; redeemedAt?: string | null; revokedAt?: string | null; createdAt: string; organization?: { id: string; name: string; slug: string }; role?: { id: string; name: string; key: string } | null; invitationToken?: string };
export type PlatformDemoRequest = { id: string; name: string; email: string; company: string; phone?: string | null; message?: string | null; status: string; createdAt: string };
export type PlatformPlan = { id: string; key: string; name: string; description?: string | null; isActive: boolean };
export type PlatformSubscription = { id: string; organizationId: string; planId: string; status: string; startsAt: string; endsAt?: string | null; trialEndsAt?: string | null; plan?: PlatformPlan };
export type PlatformAuditLog = { id: string; userId?: string | null; organizationId?: string | null; action: string; entityType: string; entityId: string; createdAt: string };
export type Paginated<T> = { data: T[]; meta: { page: number; pageSize: number; total: number; totalPages: number } };

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await apiFetch(path, { ...init, headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) } });
  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try { const body = await res.json(); message = body?.message ?? body?.error ?? message; } catch {}
    throw new Error(Array.isArray(message) ? message.join(', ') : message);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export async function fetchPlatformMe() { return request<PlatformUser>('/platform/me'); }
export async function fetchPlatformOverview() { return request<PlatformOverview>('/platform/overview'); }
export async function fetchPlatformOrganizations(params: Record<string, string | number | undefined> = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== '' && v !== null) search.set(k, String(v)); });
  return request<PlatformOrganization[]>(`/platform/organizations?${search.toString()}`);
}
export async function fetchPlatformOrganization(id: string) { return request<PlatformOrganization>(`/platform/organizations/${id}`); }
export async function updateOrganizationStatus(id: string, status: string) { return request<PlatformOrganization>(`/platform/organizations/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }); }
export async function provisionOrganization(payload: Record<string, unknown>) { return request<{ organization: PlatformOrganization; invitation: PlatformInvitation; invitationToken?: string }>('/platform/organizations/provision', { method: 'POST', body: JSON.stringify(payload) }); }
export async function fetchPlatformInvitations(organizationId?: string) {
  const q = organizationId ? `?organizationId=${encodeURIComponent(organizationId)}` : '';
  return request<PlatformInvitation[]>(`/platform/invitations${q}`);
}
export async function createPlatformInvitation(payload: Record<string, unknown>) { return request<PlatformInvitation>('/platform/invitations', { method: 'POST', body: JSON.stringify(payload) }); }
export async function revokePlatformInvitation(id: string, reason?: string) { return request<PlatformInvitation>(`/platform/invitations/${id}/revoke`, { method: 'POST', body: JSON.stringify({ reason }) }); }

export type PlatformAdminInvitation = { id: string; email: string; platformRoleId: string; status: string; expiresAt: string; redeemedAt?: string | null; revokedAt?: string | null; createdAt: string; platformRole?: { id: string; key: string; name: string } | null; invitationToken?: string };
export async function fetchPlatformAdminInvitations(params: Record<string, string | number | undefined> = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== '' && v !== null) search.set(k, String(v)); });
  return request<{ data: PlatformAdminInvitation[]; meta: { page: number; pageSize: number; total: number; totalPages: number } }>(`/platform/admin-invitations?${search.toString()}`);
}
export async function createPlatformAdminInvitation(payload: Record<string, unknown>) { return request<PlatformAdminInvitation>('/platform/admin-invitations', { method: 'POST', body: JSON.stringify(payload) }); }
export async function revokePlatformAdminInvitation(id: string, reason?: string) { return request<PlatformAdminInvitation>(`/platform/admin-invitations/${id}/revoke`, { method: 'POST', body: JSON.stringify({ reason }) }); }
export async function validatePlatformAdminInvitation(token: string) { return request<{ email: string; role: { id: string; key: string; name: string }; expiresAt: string }>('/public/platform-admin-invitations/validate', { method: 'POST', body: JSON.stringify({ token }) }); }
export async function acceptPlatformAdminInvitation(payload: { token: string; password: string; confirmPassword?: string; firstName?: string; lastName?: string }) { return request<{ id: string; email: string }>('/public/platform-admin-invitations/accept', { method: 'POST', body: JSON.stringify(payload) }); }

export async function fetchPlatformRoles() { return request<{ id: string; key: string; name: string }[]>('/platform/roles'); }

export type PlatformUserRecord = { id: string; email: string; firstName: string; lastName: string; phone?: string | null; avatarUrl?: string | null; timeZone: string; locale: string; isActive: boolean; lastLoginAt?: string | null; createdAt: string; updatedAt: string; platformRoleId?: string | null; platformRole?: { id: string; key: string; name: string; scope: string } | null };
export async function fetchPlatformUsers(params: Record<string, string | number | undefined> = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== '' && v !== null) search.set(k, String(v)); });
  return request<{ data: PlatformUserRecord[]; meta: { page: number; pageSize: number; total: number; totalPages: number } }>(`/platform/users?${search.toString()}`);
}
export async function fetchPlatformUser(id: string) { return request<PlatformUserRecord>(`/platform/users/${id}`); }
export async function updatePlatformUser(id: string, payload: Record<string, unknown>) { return request<PlatformUserRecord>(`/platform/users/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }); }
export async function updatePlatformUserStatus(id: string, isActive: boolean) { return request<PlatformUserRecord>(`/platform/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({ isActive }) }); }

export async function fetchPublicPlans() { return request<PlatformPlan[]>('/public/plans'); }
export async function submitDemoRequest(payload: Record<string, unknown>) { return request<PlatformDemoRequest>('/public/demo-requests', { method: 'POST', body: JSON.stringify(payload) }); }

export async function fetchDemoRequests() { return request<PlatformDemoRequest[]>('/platform/demo-requests'); }
export async function updateDemoRequestStatus(id: string, status: string) { return request<PlatformDemoRequest>(`/platform/demo-requests/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }); }
export async function fetchPlans() { return request<PlatformPlan[]>('/platform/plans'); }
export async function createPlan(payload: Record<string, unknown>) { return request<PlatformPlan>('/platform/plans', { method: 'POST', body: JSON.stringify(payload) }); }
export async function updatePlan(id: string, payload: Record<string, unknown>) { return request<PlatformPlan>(`/platform/plans/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }); }
export async function fetchOrganizationSubscription(id: string) { return request<PlatformSubscription>(`/platform/organizations/${id}/subscription`); }
export async function assignSubscription(id: string, payload: Record<string, unknown>) { return request<PlatformSubscription>(`/platform/organizations/${id}/subscription`, { method: 'POST', body: JSON.stringify(payload) }); }
export async function updateSubscriptionStatus(id: string, status: string) { return request<PlatformSubscription>(`/platform/organizations/${id}/subscription/status`, { method: 'PATCH', body: JSON.stringify({ status }) }); }
export async function fetchAuditLogs(params: Record<string, string | number | undefined> = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== '' && v !== null) search.set(k, String(v)); });
  return request<Paginated<PlatformAuditLog>>(`/platform/audit-logs?${search.toString()}`);
}
