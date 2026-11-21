'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import * as P from '@/lib/platform';

export default function FeaturesPage() {
  const [plans, setPlans] = useState<P.PlatformPlan[]>([]);

  useEffect(() => {
    P.fetchPublicPlans().then(setPlans).catch(() => setPlans([]));
  }, []);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="text-xl font-bold text-blue-600">People Pilot</div>
          <nav className="hidden gap-6 text-sm font-medium text-slate-600 md:flex">
            <Link href="/" className="hover:text-blue-600">Home</Link>
            <Link href="/features" className="hover:text-blue-600 active">Features</Link>
            <Link href="/pricing" className="hover:text-blue-600">Pricing</Link>
            <Link href="/contact" className="hover:text-blue-600">Contact</Link>
          </nav>
          <div className="flex gap-3">
            <Link href="/login" className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium">
              Login
            </Link>
            <Link href="/book-demo" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white">
              Start Free Trial
            </Link>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-6 py-16">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 mb-4">Features</h2>
          <p className="text-lg text-slate-600 max-w-2xl mx-auto">
            People Pilot provides a comprehensive suite of modules to manage every aspect of your workforce.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="rounded-xl border border-slate-200 p-6 hover:border-blue-500 transition-colors">
            <h3 className="text-xl font-semibold text-slate-900 mb-2">Employee Management</h3>
            <p className="text-slate-600">Full employee profiles, org chart, directory and search</p>
          </div>
          <div className="rounded-xl border border-slate-200 p-6 hover:border-blue-500 transition-colors">
            <h3 className="text-xl font-semibold text-slate-900 mb-2">Attendance</h3>
            <p className="text-slate-600">Track time, shifts, late arrivals and early leaves</p>
          </div>
          <div className="rounded-xl border border-slate-200 p-6 hover:border-blue-500 transition-colors">
            <h3 className="text-xl font-semibold text-slate-900 mb-2">Leave Management</h3>
            <p className="text-slate-600">Request, approve and track leave with balance tracking</p>
          </div>
          <div className="rounded-xl border border-slate-200 p-6 hover:border-blue-500 transition-colors">
            <h3 className="text-xl font-semibold text-slate-900 mb-2">Recruitment</h3>
            <p className="text-slate-600">Post jobs, track candidates, manage interviews and hiring</p>
          </div>
          <div className="rounded-xl border border-slate-200 p-6 hover:border-blue-500 transition-colors">
            <h3 className="text-xl font-semibold text-slate-900 mb-2">Payroll</h3>
            <p className="text-slate-600">Salary structures, components, payslips and tax calculations</p>
          </div>
          <div className="rounded-xl border border-slate-200 p-6 hover:border-blue-500 transition-colors">
            <h3 className="text-xl font-semibold text-slate-900 mb-2">Reporting</h3>
            <p className="text-slate-600">Custom reports, analytics and audit logs</p>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto max-w-7xl px-6 text-sm text-slate-500">
          <p>People Pilot - Cloud-hosted human resource management.</p>
          <div className="mt-3 flex gap-4">
            <Link href="/features" className="hover:text-blue-600">Features</Link>
            <Link href="/pricing" className="hover:text-blue-600">Pricing</Link>
            <Link href="/contact" className="hover:text-blue-600">Contact</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
