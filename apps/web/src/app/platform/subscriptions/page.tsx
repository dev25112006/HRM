'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import * as P from '@/lib/platform';

const statusOptions = [
  { value: 'TRIAL', label: 'Trial' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PAST_DUE', label: 'Past due' },
  { value: 'SUSPENDED', label: 'Suspended' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

function money(amountMinor: number, currency: string) {
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amountMinor / 100); }
  catch { return `${currency} ${(amountMinor / 100).toFixed(2)}`; }
}

function currentStatus(subscription: P.PlatformSubscription | null) {
  if (!subscription) return 'Unassigned';
  const expiry = subscription.status === 'TRIAL' ? subscription.trialEndsAt : subscription.endsAt;
  if (expiry && new Date(expiry).getTime() < Date.now() && !['CANCELLED', 'SUSPENDED'].includes(subscription.status)) return 'EXPIRED';
  return subscription.status;
}

export default function PlatformSubscriptionsPage() {
  const [organizations, setOrganizations] = useState<P.PlatformOrganization[]>([]);
  const [subscriptions, setSubscriptions] = useState<Record<string, P.PlatformSubscription | null>>({});
  const [plans, setPlans] = useState<P.PlatformPlan[]>([]);
  const [orgId, setOrgId] = useState('');
  const [planKey, setPlanKey] = useState('');
  const [priceId, setPriceId] = useState('');
  const [status, setStatus] = useState<'TRIAL' | 'ACTIVE'>('TRIAL');
  const [trialEndsAt, setTrialEndsAt] = useState('');
  const [reviewOpen, setReviewOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [orgs, availablePlans] = await Promise.all([P.fetchPlatformOrganizations({}), P.fetchPlans()]);
      setOrganizations(orgs);
      setPlans(availablePlans);
      const subs: Record<string, P.PlatformSubscription | null> = {};
      await Promise.all(orgs.map(async (org) => {
        try { subs[org.id] = await P.fetchOrganizationSubscription(org.id); }
        catch (err) {
          if (err instanceof Error && /not found/i.test(err.message)) subs[org.id] = null;
          else throw err;
        }
      }));
      setSubscriptions(subs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load subscriptions');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const selectedPlan = plans.find((plan) => plan.key === planKey);
  const planPrices = selectedPlan?.prices ?? [];
  const selectedPrice = planPrices.find((price) => price.id === priceId) ?? null;
  const selectedOrganization = organizations.find((org) => org.id === orgId);
  const entitlementEntries = useMemo(() => Object.entries(selectedPlan?.entitlements ?? {}), [selectedPlan]);

  const selectPlan = (key: string) => {
    const plan = plans.find((item) => item.key === key);
    setPlanKey(key);
    setPriceId(plan?.prices?.[0]?.id ?? '');
  };

  const requestAssignment = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    if (status === 'ACTIVE' && !selectedPrice) {
      setError('An active subscription requires a configured price for this plan.');
      return;
    }
    setReviewOpen(true);
  };

  const assign = async () => {
    if (!orgId || !planKey || saving) return;
    setSaving(true);
    setError(null);
    try {
      await P.assignSubscription(orgId, {
        planKey,
        priceId: selectedPrice?.id,
        status,
        trialEndsAt: status === 'TRIAL' && trialEndsAt ? new Date(`${trialEndsAt}T23:59:59`).toISOString() : undefined,
      });
      setReviewOpen(false);
      setMessage('Subscription saved. Refresh the page to verify the persisted assignment.');
      setOrgId('');
      setPlanKey('');
      setPriceId('');
      setTrialEndsAt('');
      setStatus('TRIAL');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign subscription');
      setReviewOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (organizationId: string, next: string) => {
    setError(null);
    try {
      await P.updateSubscriptionStatus(organizationId, next);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status');
    }
  };

  if (loading) return <div className="text-sm text-slate-500">Loading subscriptions…</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Subscriptions</h1>
        <p className="mt-1 text-sm text-slate-500">Assign a catalog plan to an organization and review its saved term, price, and status.</p>
      </div>
      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      {message && <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</div>}

      <form onSubmit={requestAssignment} className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-card lg:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-medium text-slate-700">Organization
          <select value={orgId} onChange={(event) => setOrgId(event.target.value)} className="rounded-lg border border-slate-200 px-3 py-2.5" required>
            <option value="">Select organization</option>
            {organizations.map((org) => <option key={org.id} value={org.id}>{org.name} · {org.status}</option>)}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-slate-700">Plan
          <select value={planKey} onChange={(event) => selectPlan(event.target.value)} className="rounded-lg border border-slate-200 px-3 py-2.5" required>
            <option value="">Select plan</option>
            {plans.map((plan) => <option key={plan.id} value={plan.key}>{plan.name}</option>)}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-slate-700">Billing cycle and price
          <select value={priceId} onChange={(event) => setPriceId(event.target.value)} className="rounded-lg border border-slate-200 px-3 py-2.5" disabled={!planPrices.length}>
            {!planPrices.length && <option value="">No active price configured</option>}
            {planPrices.map((price) => <option key={price.id} value={price.id}>{price.billingInterval.replace('_', ' ')} · {money(price.amountMinor, price.currency)}</option>)}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-slate-700">Assignment status
          <select value={status} onChange={(event) => setStatus(event.target.value as 'TRIAL' | 'ACTIVE')} className="rounded-lg border border-slate-200 px-3 py-2.5">
            <option value="TRIAL">Trial</option>
            <option value="ACTIVE" disabled={!selectedPrice}>Active (requires an active catalog price)</option>
          </select>
        </label>
        {status === 'TRIAL' && <label className="grid gap-1.5 text-sm font-medium text-slate-700">Trial end date (optional)
          <input type="date" value={trialEndsAt} onChange={(event) => setTrialEndsAt(event.target.value)} min={new Date().toISOString().slice(0, 10)} className="rounded-lg border border-slate-200 px-3 py-2.5" />
        </label>}
        {selectedPlan && <div className="rounded-lg bg-slate-50 p-4 text-sm text-slate-700 lg:col-span-2">
          <p className="font-semibold text-slate-900">{selectedPlan.name}</p>
          {selectedPlan.description && <p className="mt-1">{selectedPlan.description}</p>}
          <p className="mt-2">{selectedPrice ? `${selectedPrice.billingInterval.replace('_', ' ')} · ${money(selectedPrice.amountMinor, selectedPrice.currency)}` : 'No active price. Trial assignments only.'}</p>
          {entitlementEntries.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{entitlementEntries.map(([key, value]) => <span key={key} className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs">{key.replaceAll(/([A-Z])/g, ' $1')}: {Array.isArray(value) ? value.join(', ') : String(value)}</span>)}</div>}
        </div>}
        <div className="flex items-center justify-between gap-3 lg:col-span-2">
          <p className="text-xs text-slate-500">Changes are recorded in the platform audit log. This admin assignment does not represent a verified payment.</p>
          <button disabled={!orgId || !planKey} className="shrink-0 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">Review assignment</button>
        </div>
      </form>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500"><tr>
              <th className="px-4 py-3">Organization</th><th className="px-4 py-3">Plan</th><th className="px-4 py-3">Billing cycle</th><th className="px-4 py-3">Price</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Expires</th><th className="px-4 py-3">Change status</th>
            </tr></thead>
            <tbody className="divide-y divide-slate-100">
              {organizations.map((org) => {
                const subscription = subscriptions[org.id] ?? null;
                const expiry = subscription?.status === 'TRIAL' ? subscription.trialEndsAt : subscription?.endsAt;
                return <tr key={org.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3 font-medium text-slate-900">{org.name}</td>
                  <td className="px-4 py-3">{subscription?.plan?.name ?? 'No subscription'}</td>
                  <td className="px-4 py-3">{subscription?.price?.billingInterval?.replace('_', ' ') ?? '—'}</td>
                  <td className="px-4 py-3">{subscription?.price ? money(subscription.price.amountMinor, subscription.price.currency) : '—'}</td>
                  <td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium">{currentStatus(subscription)}</span></td>
                  <td className="px-4 py-3">{expiry ? new Date(expiry).toLocaleDateString() : '—'}</td>
                  <td className="px-4 py-3">{subscription && <select aria-label={`Change ${org.name} subscription status`} value={subscription.status} onChange={(event) => void changeStatus(org.id, event.target.value)} className="rounded border border-slate-200 px-2 py-1 text-xs">
                    {statusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>}</td>
                </tr>;
              })}
              {organizations.length === 0 && <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-500">No organizations are available.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {reviewOpen && selectedOrganization && selectedPlan && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setReviewOpen(false); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="assignment-review-title" className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
          <h2 id="assignment-review-title" className="text-lg font-semibold text-slate-900">Confirm subscription assignment</h2>
          <dl className="mt-4 space-y-3 text-sm"><div className="flex justify-between gap-4"><dt className="text-slate-500">Organization</dt><dd className="font-medium text-slate-900">{selectedOrganization.name}</dd></div><div className="flex justify-between gap-4"><dt className="text-slate-500">Plan</dt><dd className="font-medium text-slate-900">{selectedPlan.name}</dd></div><div className="flex justify-between gap-4"><dt className="text-slate-500">Price and cycle</dt><dd className="font-medium text-slate-900">{selectedPrice ? `${selectedPrice.billingInterval.replace('_', ' ')} · ${money(selectedPrice.amountMinor, selectedPrice.currency)}` : 'No price (trial only)'}</dd></div><div className="flex justify-between gap-4"><dt className="text-slate-500">Status</dt><dd className="font-medium text-slate-900">{status}{status === 'TRIAL' && trialEndsAt ? ` until ${new Date(`${trialEndsAt}T00:00:00`).toLocaleDateString()}` : ''}</dd></div></dl>
          <p className="mt-4 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">This administrative assignment changes entitlements. It does not confirm or create a payment transaction.</p>
          <div className="mt-6 flex justify-end gap-3"><button type="button" disabled={saving} onClick={() => setReviewOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm">Cancel</button><button type="button" disabled={saving} onClick={() => void assign()} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">{saving ? 'Saving…' : 'Confirm assignment'}</button></div>
        </section>
      </div>}
    </div>
  );
}
