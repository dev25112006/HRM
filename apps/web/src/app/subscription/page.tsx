'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchMe, type AuthUser } from '@/lib/auth';
import { apiFetch } from '@/lib/http';

type Price = { id: string; amountMinor: number; currency: string; billingInterval: 'MONTHLY' | 'YEARLY' | 'ONE_TIME' };
type Plan = { id: string; key: string; name: string; description?: string | null; tierRank: number; isActive: boolean; entitlements?: Record<string, unknown> | null; prices: Price[] };
type Current = { subscription: null | { status: string; accessRestricted: boolean; renewalRequired: boolean; intentionallyPaused: boolean; suspensionReason?: string | null; expiresAt?: string | null; graceEndsAt?: string | null; plan: { id: string; key: string; name: string; tierRank: number }; price: Price | null; entitlements: Record<string, unknown> }; usage: null | { employeeCount: number; employeeLimit: number | null; isWithinLimit: boolean }; daysRemaining: number | null };
type Payment = { id: string; provider: string; providerPaymentId: string; status: string; amountMinor: number; currency: string; verifiedAt?: string | null; createdAt: string; order: { planSnapshot: { planName?: string; action?: string } | null; status: string } };
type Event = { id: string; action: string; createdAt: string; newValues?: Record<string, unknown> | null; actor?: { firstName: string; lastName: string } | null };
async function load<T>(path: string): Promise<T> { const res = await apiFetch(path, { cache: 'no-store' }); const body = await res.json(); if (!res.ok) throw new Error(body?.message ?? `Request failed (${res.status})`); return body as T; }
const money = (minor: number, currency: string) => new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(minor / 100);

export default function SubscriptionPage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [current, setCurrent] = useState<Current | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    try {
      const me = await fetchMe();
      if (!['org_admin', 'hr_manager'].includes(me.role ?? '') || !me.permissions.includes('subscriptions.view')) { setError('Your role cannot access subscription management.'); return; }
      setUser(me);
      const [c, p, h, pay] = await Promise.all([
        load<Current>('/subscriptions/current'), load<Plan[]>('/subscriptions/plans'), load<Event[]>('/subscriptions/history'), load<Payment[]>('/subscriptions/payments'),
      ]);
      setCurrent(c); setPlans(p); setEvents(h); setPayments(pay);
    } catch (e) { setError(e instanceof Error ? e.message : 'Subscription details are unavailable.'); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  const canPay = Boolean(user?.permissions.includes('subscriptions.billing.manage'));
  const subscription = current?.subscription ?? null;
  const actionFor = (plan: Plan): 'SUBSCRIBE' | 'RENEW' | 'UPGRADE' | null => {
    if (!subscription || subscription.status === 'EXPIRED' || subscription.status === 'CANCELLED' || subscription.status === 'TRIAL') return 'SUBSCRIBE';
    if (subscription.intentionallyPaused) return null;
    if (subscription.status === 'PAST_DUE' || subscription.renewalRequired || subscription.intentionallyPaused) return plan.id === subscription.plan.id ? 'RENEW' : null;
    if (plan.id === subscription.plan.id) return null;
    return plan.tierRank > subscription.plan.tierRank ? 'UPGRADE' : null;
  };
  const doCheckout = async (plan: Plan, price: Price, action: 'SUBSCRIBE' | 'RENEW' | 'UPGRADE') => {
    setBusy(`${plan.id}:${price.id}`); setError('');
    try {
      const response = await apiFetch('/subscriptions/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ planKey: plan.key, priceId: price.id, action }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body?.message ?? 'Could not start PayU checkout.');
      const session = body.paymentSession;
      if (!session || session.provider !== 'payu' || !session.fields || typeof session.checkoutUrl !== 'string' || new URL(session.checkoutUrl).hostname !== 'test.payu.in' && new URL(session.checkoutUrl).hostname !== 'secure.payu.in') throw new Error('The PayU checkout response was invalid.');
      const form = document.createElement('form'); form.method = 'POST'; form.action = session.checkoutUrl;
      Object.entries(session.fields as Record<string, string>).forEach(([name, value]) => { const input = document.createElement('input'); input.type = 'hidden'; input.name = name; input.value = value; form.appendChild(input); });
      document.body.appendChild(form); form.submit();
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not start checkout.'); setBusy(null); }
  };
  const currentPrice = useMemo(() => subscription?.price ? money(subscription.price.amountMinor, subscription.price.currency) : null, [subscription]);
  if (error && !current) return <section className="rounded-xl border border-border bg-card p-6" role="alert"><h1 className="text-xl font-semibold">Subscription</h1><p className="mt-2 text-sm text-muted-foreground">{error}</p></section>;
  if (!current) return <div className="text-sm text-muted-foreground">Loading subscription…</div>;
  return <div className="space-y-7">
    <header><p className="text-sm font-medium text-primary">Workspace billing</p><h1 className="mt-1 text-3xl font-semibold">Subscription</h1><p className="mt-2 text-sm text-muted-foreground">Manage access and billing for {user?.organization?.name ?? 'your organization'}.</p></header>
    {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {subscription?.accessRestricted && <section role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-amber-950"><h2 className="font-semibold">{subscription.intentionallyPaused ? 'Subscription paused' : subscription.status === 'EXPIRED' ? 'Trial expired' : 'Renewal required'}</h2><p className="mt-1 text-sm">Workspace access is restricted while billing is resolved. Your HRM data remains stored safely. {subscription.intentionallyPaused ? 'Contact your platform administrator to resume this intentionally paused subscription.' : ''} {subscription.graceEndsAt ? `Grace period ends ${new Date(subscription.graceEndsAt).toLocaleDateString()}.` : ''}</p></section>}
    <section className="grid gap-4 md:grid-cols-3">
      <article className="rounded-xl border border-border bg-card p-5"><p className="text-xs uppercase text-muted-foreground">Current plan</p><h2 className="mt-2 text-xl font-semibold">{subscription?.plan.name ?? 'No plan assigned'}</h2><p className="mt-1 text-sm text-muted-foreground">{subscription?.status ?? 'Choose a plan'}{currentPrice ? ` · ${currentPrice}` : ''}</p></article>
      <article className="rounded-xl border border-border bg-card p-5"><p className="text-xs uppercase text-muted-foreground">Renewal / expiry</p><h2 className="mt-2 text-xl font-semibold">{subscription?.expiresAt ? new Date(subscription.expiresAt).toLocaleDateString() : 'Not scheduled'}</h2><p className="mt-1 text-sm text-muted-foreground">{current.daysRemaining === null ? 'No end date recorded' : `${current.daysRemaining} day(s) remaining`}</p></article>
      <article className="rounded-xl border border-border bg-card p-5"><p className="text-xs uppercase text-muted-foreground">Employee usage</p><h2 className="mt-2 text-xl font-semibold">{current.usage ? `${current.usage.employeeCount} / ${current.usage.employeeLimit ?? '∞'}` : '—'}</h2><p className="mt-1 text-sm text-muted-foreground">Active employee records</p></article>
    </section>
    <section><div className="mb-3"><h2 className="text-xl font-semibold">Available plans</h2><p className="text-sm text-muted-foreground">Prices and limits are configured by your platform administrator.</p></div><div className="grid gap-4 lg:grid-cols-3">{plans.map((plan) => { const action = actionFor(plan); const ent = plan.entitlements ?? {}; const max = ent.maxEmployees ?? ent.employeeLimit; const modules = Array.isArray(ent.modules) ? ent.modules as string[] : []; const prices = plan.prices.filter((x) => ['MONTHLY', 'YEARLY'].includes(x.billingInterval)); return <article key={plan.id} className={`rounded-2xl border bg-card p-5 ${subscription?.plan.id === plan.id ? 'border-primary ring-1 ring-primary' : 'border-border'}`}><div className="flex items-start justify-between"><div><h3 className="text-lg font-semibold">{plan.name}</h3><p className="mt-1 min-h-10 text-sm text-muted-foreground">{plan.description || 'Plan details are managed by your administrator.'}</p></div>{subscription?.plan.id === plan.id ? <span className="rounded-full bg-primary/10 px-2 py-1 text-xs font-medium text-primary">Current</span> : !plan.isActive ? <span className="rounded-full bg-muted px-2 py-1 text-xs text-muted-foreground">Setup pending</span> : null}</div><ul className="my-4 space-y-2 text-sm"><li>{max == null ? 'Employee limit not set' : `Up to ${max} employees`}</li>{modules.length ? modules.map((m) => <li key={m}>✓ {m}</li>) : <li>Features not configured</li>}</ul><div className="space-y-2">{prices.map((price) => { const diff = action === 'UPGRADE' && subscription?.price ? price.amountMinor - subscription.price.amountMinor : null; return <div key={price.id} className="flex items-center justify-between gap-2 border-t border-border pt-3"><span className="text-sm"><strong>{money(price.amountMinor, price.currency)}</strong> / {price.billingInterval.toLowerCase()}{diff !== null ? <small className="block text-muted-foreground">Due now: {money(Math.max(0, diff), price.currency)}</small> : null}</span>{plan.isActive && action && canPay && <button disabled={Boolean(busy)} onClick={() => void doCheckout(plan, price, action)} className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-60">{busy === `${plan.id}:${price.id}` ? 'Opening…' : action === 'RENEW' ? 'Renew' : action === 'UPGRADE' ? 'Upgrade' : 'Subscribe'}</button>}</div>; })}{prices.length === 0 && <p className="text-xs text-muted-foreground">Pricing is not configured yet.</p>}</div></article>; })}{plans.length === 0 && <p className="text-sm text-muted-foreground">There are no subscription plans configured.</p>}</div></section>
    {!canPay && <p className="text-sm text-muted-foreground">Contact an organization billing administrator to change the plan.</p>}
    <section className="grid gap-6 lg:grid-cols-2"><div><h2 className="mb-3 text-lg font-semibold">Payment history</h2><div className="overflow-x-auto rounded-xl border border-border"><table className="w-full text-left text-sm"><thead className="bg-muted/40"><tr><th className="p-3">Date</th><th className="p-3">Plan</th><th className="p-3">Amount</th><th className="p-3">Status</th></tr></thead><tbody>{payments.map((p) => <tr key={p.id} className="border-t border-border"><td className="p-3">{new Date(p.createdAt).toLocaleDateString()}</td><td className="p-3">{p.order.planSnapshot?.planName ?? 'Subscription'}</td><td className="p-3">{money(p.amountMinor, p.currency)}</td><td className="p-3">{p.status}</td></tr>)}{payments.length === 0 && <tr><td className="p-3 text-muted-foreground" colSpan={4}>No payments recorded.</td></tr>}</tbody></table></div></div><div><h2 className="mb-3 text-lg font-semibold">Subscription history</h2><div className="space-y-2">{events.map((e) => <article key={e.id} className="rounded-lg border border-border p-3"><p className="text-sm font-medium">{e.action.replaceAll('_', ' ')}</p><p className="mt-1 text-xs text-muted-foreground">{new Date(e.createdAt).toLocaleString()}{e.actor ? ` · ${e.actor.firstName} ${e.actor.lastName}` : ''}</p></article>)}{events.length === 0 && <p className="text-sm text-muted-foreground">No subscription changes recorded.</p>}</div></div></section>
  </div>;
}
