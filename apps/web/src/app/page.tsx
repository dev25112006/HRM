'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import * as P from '@/lib/platform';

export default function LandingPage() {
  const [plans, setPlans] = useState<P.PlatformPlan[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    P.fetchPublicPlans().then(setPlans).catch(() => setPlans([]));
  }, []);

  const submitDemo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await P.submitDemoRequest({ name, email, company, phone: phone || undefined, message: message || undefined });
      setSuccess('Demo request submitted. Our team will contact you shortly.');
      setName(''); setEmail(''); setCompany(''); setPhone(''); setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit demo request');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="text-xl font-bold text-blue-600">MYR HRM</div>
          <nav className="hidden gap-6 text-sm font-medium text-slate-600 md:flex">
            <a href="#features" className="hover:text-blue-600">Features</a>
            <a href="#pricing" className="hover:text-blue-600">Pricing</a>
            <a href="#demo" className="hover:text-blue-600">Demo</a>
          </nav>
          <div className="flex gap-3">
            <Link href="/login" className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium">Login</Link>
            <a href="#demo" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white">Request Demo</a>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-6 py-20">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-blue-600">Multi-tenant HRM SaaS</p>
            <h1 className="mt-4 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">Manage your workforce with confidence</h1>
            <p className="mt-6 text-lg text-slate-600">Centralize employee records, attendance, leave workflows, approvals, and organization administration in one secure platform.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#demo" className="rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white">Request Demo</a>
              <a href="#features" className="rounded-lg border border-slate-200 px-6 py-3 text-sm font-semibold">Explore Features</a>
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 shadow-card">
            <div className="rounded-xl bg-white p-4 shadow-sm">
              <p className="text-sm font-semibold text-slate-900">HRM Dashboard Preview</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-blue-50 p-4"><p className="text-xs text-slate-500">Employees</p><p className="text-xl font-bold text-blue-600">1,248</p></div>
                <div className="rounded-lg bg-emerald-50 p-4"><p className="text-xs text-slate-500">Present</p><p className="text-xl font-bold text-emerald-600">1,102</p></div>
                <div className="rounded-lg bg-amber-50 p-4"><p className="text-xs text-slate-500">On leave</p><p className="text-xl font-bold text-amber-600">86</p></div>
                <div className="rounded-lg bg-violet-50 p-4"><p className="text-xs text-slate-500">Pending approvals</p><p className="text-xl font-bold text-violet-600">14</p></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="bg-slate-50 py-20">
        <div className="mx-auto max-w-7xl px-6">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900">Core HR capabilities</h2>
          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[
              ['Employee Management', 'Maintain employee profiles, departments, branches and designations.'],
              ['Attendance Management', 'Track check-ins, check-outs, shifts and attendance status.'],
              ['Leave Management', 'Submit, approve, reject and cancel leave with balance tracking.'],
              ['Organization Management', 'Manage multiple organizations with tenant isolation.'],
              ['Role Management', 'Assign role-based permissions to users.'],
              ['Reporting', 'View dashboards and operational summaries.'],
            ].map(([title, desc]) => (
              <div key={title} className="rounded-xl border border-slate-200 bg-white p-6 shadow-card">
                <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm text-slate-600">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-6 py-20">
        <h2 className="text-3xl font-bold tracking-tight text-slate-900">Why choose MYR HRM</h2>
        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[
            ['Centralized HR operations', 'Keep employee, attendance and leave workflows in one place.'],
            ['Multi-organization support', 'Isolate each client organization securely.'],
            ['Role-based access', 'Control functionality through permissions.'],
            ['Secure data isolation', 'Tenant data is separated by organization.'],
            ['Simplified workflows', 'Reduce manual HR administration.'],
            ['Scalable SaaS architecture', 'Built for growing organizations.'],
          ].map(([title, desc]) => (
            <div key={title} className="rounded-xl border border-slate-200 bg-white p-6 shadow-card">
              <h3 className="text-base font-semibold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm text-slate-600">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="pricing" className="bg-slate-50 py-20">
        <div className="mx-auto max-w-7xl px-6">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900">Pricing</h2>
          <p className="mt-2 text-slate-600">Active plans from the platform catalog.</p>
          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {plans.length === 0 ? <p className="text-sm text-slate-500">No active plans available.</p> : plans.map((plan) => (
              <div key={plan.id} className="rounded-xl border border-slate-200 bg-white p-6 shadow-card">
                <h3 className="text-lg font-semibold text-slate-900">{plan.name}</h3>
                <p className="mt-1 text-sm text-slate-500">{plan.key}</p>
                {plan.description && <p className="mt-3 text-sm text-slate-600">{plan.description}</p>}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="demo" className="mx-auto max-w-7xl px-6 py-20">
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-bold tracking-tight text-slate-900">Request a demo</h2>
            <p className="mt-4 text-slate-600">Tell us about your organization and our team will follow up.</p>
          </div>
          <form onSubmit={submitDemo} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-card">
            {error && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
            {success && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{success}</div>}
            <input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" required />
            <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" required />
            <input placeholder="Company" value={company} onChange={(e) => setCompany(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" required />
            <input placeholder="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            <textarea placeholder="Message" value={message} onChange={(e) => setMessage(e.target.value)} rows={4} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            <button disabled={submitting} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">{submitting ? 'Submitting...' : 'Submit demo request'}</button>
          </form>
        </div>
      </section>

      <section className="bg-slate-50 py-16">
        <div className="mx-auto max-w-7xl px-6">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Frequently asked questions</h2>
          <div className="mt-6 space-y-4">
            {[
              ['Is this a multi-tenant platform?', 'Yes, each organization is isolated with its own users and HR data.'],
              ['Can I manage leave approvals?', 'Yes, leave workflows include submission, approval, rejection and cancellation.'],
              ['Is attendance tracked?', 'Yes, attendance records and leave synchronization are supported.'],
            ].map(([q, a]) => (
              <div key={q} className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
                <p className="font-semibold text-slate-900">{q}</p>
                <p className="mt-2 text-sm text-slate-600">{a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white py-10">
        <div className="mx-auto max-w-7xl px-6 text-sm text-slate-500">
          <p>MYR HRM - Cloud-hosted human resource management.</p>
          <div className="mt-3 flex gap-4">
            <Link href="/login" className="hover:text-blue-600">Login</Link>
            <a href="#demo" className="hover:text-blue-600">Request Demo</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
