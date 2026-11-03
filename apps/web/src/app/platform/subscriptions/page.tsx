'use client';

import { useEffect, useState } from 'react';
import * as P from '@/lib/platform';

export default function PlatformSubscriptionsPage() {
  const [organizations, setOrganizations] = useState<P.PlatformOrganization[]>([]);
  const [subscriptions, setSubscriptions] = useState<Record<string, P.PlatformSubscription | null>>({});
  const [plans, setPlans] = useState<P.PlatformPlan[]>([]);
  const [orgId, setOrgId] = useState('');
  const [planKey, setPlanKey] = useState('');
  const [status, setStatus] = useState('TRIAL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [orgs, pls] = await Promise.all([P.fetchPlatformOrganizations({}), P.fetchPlans()]);
      setOrganizations(orgs);
      setPlans(pls);
      const subs: Record<string, P.PlatformSubscription | null> = {};
      await Promise.all(orgs.map(async (o) => {
        try { subs[o.id] = await P.fetchOrganizationSubscription(o.id); } catch { subs[o.id] = null; }
      }));
      setSubscriptions(subs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load subscriptions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const assign = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await P.assignSubscription(orgId, { planKey, status });
      setMessage('Subscription assigned.');
      setOrgId('');
      setPlanKey('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign subscription');
    }
  };

  const changeStatus = async (orgId: string, next: string) => {
    try {
      await P.updateSubscriptionStatus(orgId, next);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status');
    }
  };

  if (loading) return <div className="text-sm text-slate-500">Loading subscriptions…</div>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Subscriptions</h1>
      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      {message && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</div>}

      <form onSubmit={assign} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-card sm:grid-cols-4">
        <select value={orgId} onChange={(e) => setOrgId(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" required>
          <option value="">Select organization</option>
          {organizations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
        <select value={planKey} onChange={(e) => setPlanKey(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" required>
          <option value="">Select plan</option>
          {plans.map((p) => <option key={p.id} value={p.key}>{p.name}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
          <option value="TRIAL">Trial</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
        <button className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white">Assign subscription</button>
      </form>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <tr><th className="px-4 py-3">Organization</th><th className="px-4 py-3">Plan</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {organizations.map((o) => {
                const sub = subscriptions[o.id];
                return (
                  <tr key={o.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">{o.name}</td>
                    <td className="px-4 py-3">{sub?.plan?.name ?? 'None'}</td>
                    <td className="px-4 py-3">{sub?.status ?? 'None'}</td>
                    <td className="px-4 py-3">
                      {sub && (
                        <select value={sub.status} onChange={(e) => changeStatus(o.id, e.target.value)} className="rounded border border-slate-200 px-2 py-1 text-xs">
                          <option value="TRIAL">Trial</option>
                          <option value="ACTIVE">Active</option>
                          <option value="PAST_DUE">Past due</option>
                          <option value="SUSPENDED">Suspended</option>
                          <option value="CANCELLED">Cancelled</option>
                        </select>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
