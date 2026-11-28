'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
const API = (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000').replace(/\/$/, '');
type Status = { paymentId: string; orderId: string; paymentStatus: string; orderStatus: string };

function SandboxPayment() {
  const params = useSearchParams();
  const paymentId = params?.get('paymentId') ?? '';
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    if (!paymentId) return;
    const res = await fetch(`${API}/api/v1/checkout/payments/${encodeURIComponent(paymentId)}/status`, { cache: 'no-store' });
    if (res.ok) { const next = await res.json() as Status; setStatus(next); }
  }, [paymentId]);
  useEffect(() => { void refresh(); const timer = window.setInterval(() => void refresh(), 2500); return () => window.clearInterval(timer); }, [refresh]);

  async function complete(result: 'SUCCEEDED' | 'FAILED' | 'CANCELLED') {
    setBusy(true); setError('');
    try {
      const res = await fetch(`${API}/api/v1/sandbox/payments/${encodeURIComponent(paymentId)}/complete`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ status: result }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message ?? 'Sandbox payment could not be processed.');
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'Payment request failed.'); }
    finally { setBusy(false); }
  }

  useEffect(() => {
    if (!status?.orderId) return;
    const token = sessionStorage.getItem(`hrm-order-access-${status.orderId}`);
    if (!token) return;
    const poll = async () => {
      const res = await fetch(`${API}/api/v1/orders/${status.orderId}`, { headers: { authorization: `Bearer ${token}` }, cache: 'no-store' });
      if (res.ok) { const order = await res.json(); setStatus((current) => current ? { ...current, orderStatus: order.status } : current); }
    };
    void poll(); const timer = window.setInterval(() => void poll(), 3000); return () => window.clearInterval(timer);
  }, [status?.orderId]);

  if (!paymentId) return <p>Missing payment session reference.</p>;
  return <main className="min-h-screen bg-slate-50 p-6 text-slate-900"><section className="mx-auto mt-16 max-w-lg rounded-2xl border bg-white p-7 shadow-sm"><p className="text-sm font-semibold uppercase tracking-wide text-blue-700">Sandbox payment</p><h1 className="mt-2 text-2xl font-bold">Test checkout</h1><p className="mt-3 text-slate-600">This local test screen simulates a provider event. The API signs and verifies the event; this button does not directly mark an order paid.</p>
    <div className="mt-5 rounded-lg bg-slate-50 p-4 text-sm"><p>Payment: {status?.paymentStatus ?? 'Loading…'}</p><p className="mt-1">Workspace: {status?.orderStatus ?? 'Checking status…'}</p></div>
    {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
    {status?.paymentStatus === 'PENDING' && <div className="mt-6 flex flex-wrap gap-3"><button disabled={busy} onClick={() => void complete('SUCCEEDED')} className="rounded-lg bg-emerald-700 px-4 py-2 text-white">Simulate successful payment</button><button disabled={busy} onClick={() => void complete('FAILED')} className="rounded-lg border px-4 py-2">Simulate failed payment</button><button disabled={busy} onClick={() => void complete('CANCELLED')} className="rounded-lg border px-4 py-2">Cancel</button></div>}
    {status?.paymentStatus === 'SUCCEEDED' && <p className="mt-5 font-medium text-emerald-800">Payment verified. Workspace provisioning is {status.orderStatus.toLowerCase().replaceAll('_', ' ')}.</p>}
    {status?.paymentStatus === 'FAILED' && <p className="mt-5 font-medium text-red-800">Payment failed. No workspace has been provisioned.</p>}
    {status?.paymentStatus === 'CANCELLED' && <p className="mt-5 font-medium text-slate-700">Payment cancelled. No workspace has been provisioned.</p>}
    {status?.orderId && <Link href={`/orders/${status.orderId}`} className="mt-5 inline-block text-sm font-medium text-blue-700 underline">View your order and workspace status</Link>}
  </section></main>;
}

export default function SandboxCheckoutPage() { return <Suspense fallback={<main className="p-8">Loading checkout…</main>}><SandboxPayment /></Suspense>; }
