'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import * as P from '@/lib/platform';

export default function PlatformOrganizationDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ? String(params.id) : '';
  const [organization, setOrganization] = useState<P.PlatformOrganization | null>(null);
  const [subscription, setSubscription] = useState<P.PlatformSubscription | null>(null);
  const [invitations, setInvitations] = useState<P.PlatformInvitation[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<P.PlatformOrganizationLeaveTypes | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [org, subs, invs, types] = await Promise.all([
          P.fetchPlatformOrganization(id),
          P.fetchOrganizationSubscription(id).catch(() => null),
          P.fetchPlatformInvitations(id),
          P.fetchPlatformOrganizationLeaveTypes(id),
        ]);
        setOrganization(org);
        setSubscription(subs);
        setInvitations(invs);
        setLeaveTypes(types);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load organization');
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading) return <div className="text-sm text-slate-500">Loading organization…</div>;
  if (error) return <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>;
  if (!organization) return null;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{organization.name}</h1>
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
        <p className="text-sm text-slate-700">Slug: {organization.slug}</p>
        <p className="text-sm text-slate-700">Status: {organization.status}</p>
        <p className="text-sm text-slate-700">Members: {organization._count?.memberships ?? 0}</p>
        <p className="text-sm text-slate-700">Employees: {organization._count?.employeeProfiles ?? 0}</p>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
        <h2 className="mb-3 text-base font-semibold text-slate-900">Subscription</h2>
        {subscription ? (
          <div className="text-sm text-slate-700">
            <p>Plan: {subscription.plan?.name ?? subscription.planId}</p>
            <p>Status: {subscription.status}</p>
            <p>Starts: {subscription.startsAt.slice(0, 10)}</p>
          </div>
        ) : <p className="text-sm text-slate-500">No subscription assigned.</p>}
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
        <h2 className="mb-3 text-base font-semibold text-slate-900">Organization leave types</h2>
        {!leaveTypes?.data.length ? <p className="text-sm text-slate-500">No leave types are configured for this organization.</p> : (
          <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="text-xs uppercase text-slate-500"><tr><th className="px-3 py-2">Type</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Paid</th><th className="px-3 py-2">Annual allowance</th><th className="px-3 py-2">Applications</th><th className="px-3 py-2">Balances</th></tr></thead><tbody className="divide-y divide-slate-100">{leaveTypes.data.map((type) => <tr key={type.id}><td className="px-3 py-2">{type.name} ({type.code})</td><td className="px-3 py-2">{type.isActive ? 'Active' : 'Inactive'}</td><td className="px-3 py-2">{type.paid ? 'Paid' : 'Unpaid'}</td><td className="px-3 py-2">{Number(type.annualEntitlementDays)}</td><td className="px-3 py-2">{type.usage.applications}</td><td className="px-3 py-2">{type.usage.balances}</td></tr>)}</tbody></table></div>
        )}
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
        <h2 className="mb-3 text-base font-semibold text-slate-900">Invitations</h2>
        {invitations.length === 0 ? <p className="text-sm text-slate-500">No invitations.</p> : invitations.map((i) => (
          <div key={i.id} className="border-b border-slate-100 py-2 text-sm">
            {i.email} — {i.status} (expires {i.expiresAt.slice(0, 10)})
          </div>
        ))}
      </div>
    </div>
  );
}
