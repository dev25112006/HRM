'use client';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { fetchEmployees } from '@/lib/employees';
import * as L from '@/lib/leave';
export default function LeaveBalancesPage() {
  const [balances, setBalances] = useState<L.LeaveBalance[]>([]);
  const [employees, setEmployees] = useState<{ id: string; name: string }[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<L.LeaveType[]>([]);
  const [employeeId, setEmployeeId] = useState('');
  const [leaveTypeId, setLeaveTypeId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [adjusting, setAdjusting] = useState<L.LeaveBalance | null>(null);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [txType, setTxType] = useState('ADJUSTMENT');
  const load = async () => {
    setLoading(true); setError(null);
    try {
      const params: Record<string, string | undefined> = {};
      if (employeeId) params.employeeId = employeeId;
      if (leaveTypeId) params.leaveTypeId = leaveTypeId;
      const bals = await L.fetchBalances({ ...params, pageSize: 100 });
      setBalances(bals.data);
      if (!employees.length) {
        const emps = await fetchEmployees({ pageSize: 100 });
        setEmployees(emps.data.map((e) => ({ id: e.id, name: `${e.user.firstName} ${e.user.lastName}` })));
      }
      if (!leaveTypes.length) {
        const types = await L.fetchLeaveTypes({ pageSize: 100 });
        setLeaveTypes(types.data);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load';
      if (msg.toLowerCase().includes('unauth') || msg.toLowerCase().includes('invalid token')) { window.location.href = '/login'; return; }
      setError(msg);
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [employeeId, leaveTypeId]);
  const submitAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjusting) return;
    try {
      await L.adjustBalance({ employeeId: adjusting.employeeProfileId, leaveTypeId: adjusting.leaveTypeId, amount: Number(amount), reason, transactionType: txType });
      setMessage('Balance adjusted.');
      setAdjusting(null); setAmount(''); setReason('');
      load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Adjustment failed'); }
  };
  if (loading) return <div className="px-4 py-8 text-sm text-slate-500">Loading…</div>;
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-semibold tracking-tight text-slate-900">Leave balances</h1><p className="mt-1 text-sm text-slate-500">View and adjust employee leave balances.</p></div>
      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      {message && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</div>}
      <div className="flex flex-wrap gap-3">
        <select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
          <option value="">All employees</option>
          {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
        <select value={leaveTypeId} onChange={(e) => setLeaveTypeId(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
          <option value="">All leave types</option>
          {leaveTypes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </div>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
        {balances.length === 0 ? <div className="px-4 py-8 text-sm text-slate-500">No balances found.</div> : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr><th className="px-4 py-3">Employee</th><th className="px-4 py-3">Leave type</th><th className="px-4 py-3">Available</th><th className="px-4 py-3">Used</th><th className="px-4 py-3">Pending</th><th className="px-4 py-3">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {balances.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">{b.employeeProfile?.user ? `${b.employeeProfile.user.firstName} ${b.employeeProfile.user.lastName}` : b.employeeProfileId}</td>
                    <td className="px-4 py-3">{b.leaveType?.name ?? b.leaveTypeId}</td>
                    <td className="px-4 py-3">{Number(b.availableDays).toFixed(1)}</td>
                    <td className="px-4 py-3">{Number(b.usedDays).toFixed(1)}</td>
                    <td className="px-4 py-3">{Number(b.pendingDays).toFixed(1)}</td>
                    <td className="px-4 py-3"><Button variant="outline" size="sm" onClick={() => setAdjusting(b)}>Adjust</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {adjusting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={submitAdjust} className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-slate-900">Adjust balance</h2>
            <p className="text-sm text-slate-500">{adjusting.employeeProfile?.user?.firstName} {adjusting.employeeProfile?.user?.lastName} — {adjusting.leaveType?.name}</p>
            <input type="number" step="0.5" placeholder="Amount (positive or negative)" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" required />
            <select value={txType} onChange={(e) => setTxType(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm">
              <option value="ADJUSTMENT">Adjustment</option>
            </select>
            <textarea placeholder="Reason (required)" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" required />
            <div className="flex gap-2">
              <Button type="submit">Save adjustment</Button>
              <Button type="button" variant="outline" onClick={() => setAdjusting(null)}>Cancel</Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
