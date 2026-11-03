'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import * as P from '@/lib/platform';

export default function PlatformOrganizationDetailPage() {
  const params = useParams();
  const id = String(params.id);
  const [organization, setOrganization] = useState<P.PlatformOrganization | null>(null);
  const [subscription, setSubscription] = useState<P.PlatformSubscription | null>(null);
  const [invitations, setInvitations] = useState<P.PlatformInvitation[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [org, subs, invs] = await Promise.all([
          P.fetchPlatformOrganization(id),
          P.fetchOrganizationSubscription(id).catch(() => null),
          P.fetchPlatformInvitations(id),
        ]);
        setOrganization(org);
        setSubscription(subs);
        setInvitations(invs);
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
