'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { fetchMe } from '@/lib/auth';
import { fetchEmployees } from '@/lib/employees';
import * as L from '@/lib/leave';

export default function LeavePage() {
  const [balances, setBalances] = useState<L.LeaveBalance[]>([]);
  const [applications, setApplications] = useState<L.LeaveApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const me = await fetchMe();
        const emps = await fetchEmployees({ search: me.email, pageSize: 5 });
        const emp = emps.data.find((e) => e.user.email === me.email);
        const [bals, apps] = await Promise.all([
          emp ? L.fetchEmployeeBalances(emp.id) : L.fetchBalances({ pageSize: 50 }),
          L.fetchApplications({ page: 1, pageSize: 5 }),
        ]);
        setBalances(bals.data);
        setApplications(apps.data);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to load leave data';
        if (msg.toLowerCase().includes('unauth') || msg.toLowerCase().includes('invalid token')) {
          window.location.href = '/login';
          return;
        }
        setError(msg);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const totals = balances.reduce(
    (acc, b) => {
      acc.entitlement += Number(b.entitlementDays || 0);
      acc.available += Number(b.availableDays || 0);
      acc.used += Number(b.usedDays || 0);
      acc.pending += Number(b.pendingDays || 0);
      return acc;
    },
    { entitlement: 0, available: 0, used: 0, pending: 0 },
  );

  if (loading) return <div className="px-4 py-8 text-sm text-slate-500">Loading leave…</div>;
  if (error) return <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Leave</h1>
        <p className="mt-1 text-sm text-slate-500">Track leave balances and applications.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ['Total entitlement', totals.entitlement],
          ['Available', totals.available],
          ['Used', totals.used],
          ['Pending', totals.pending],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{label}</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">{Number(value).toFixed(1)}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
          <h2 className="mb-4 text-base font-semibold text-slate-900">Leave type breakdown</h2>
          {balances.length === 0 ? (
            <p className="text-sm text-slate-500">No balances found.</p>
          ) : (
            <div className="space-y-3">
              {balances.map((b) => (
                <div key={b.id} className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{b.leaveType?.name ?? b.leaveTypeId}</p>
                    <p className="text-xs text-slate-500">Available {Number(b.availableDays).toFixed(1)} / Used {Number(b.usedDays).toFixed(1)}</p>
                  </div>
                  <Badge variant="default">{Number(b.pendingDays).toFixed(1)} pending</Badge>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Recent applications</h2>
            <Link href="/leave/applications" className="text-xs font-medium text-brand-600 hover:underline">View all</Link>
          </div>
          {applications.length === 0 ? (
            <p className="text-sm text-slate-500">No applications found.</p>
          ) : (
            <div className="space-y-3">
              {applications.map((a) => (
                <div key={a.id} className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{a.leaveType?.name ?? a.leaveTypeId}</p>
                    <p className="text-xs text-slate-500">{a.startDate.slice(0, 10)} → {a.endDate.slice(0, 10)} ({Number(a.daysRequested)} days)</p>
                  </div>
                  <Badge variant={a.status === 'APPROVED' ? 'success' : a.status === 'REJECTED' ? 'danger' : a.status === 'CANCELLED' ? 'default' : 'warning'}>{a.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link href="/leave/apply"><Button>Apply for leave</Button></Link>
        <Link href="/leave/applications"><Button variant="outline">My applications</Button></Link>
        <Link href="/leave/approvals"><Button variant="outline">Approvals</Button></Link>
        <Link href="/leave/types"><Button variant="outline">Leave types</Button></Link>
        <Link href="/leave/balances"><Button variant="outline">Balances</Button></Link>
      </div>
    </div>
  );
}
