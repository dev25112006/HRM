'use client';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { fetchEmployees } from '@/lib/employees';
import * as A from '@/lib/attendance';
import { AttendanceProofCapture } from '@/components/attendance/AttendanceProofCapture';
import { fetchMe } from '@/lib/auth';

type AsyncAction = () => Promise<unknown>;

export default function AttendancePage() {
  const [records, setRecords] = useState<A.AttendanceRecord[]>([]);
  const [summary, setSummary] = useState<A.AttendanceSummary | null>(null);
  const [employees, setEmployees] = useState<{ id: string; name: string }[]>([]);
  const [employeeId, setEmployeeId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [canManage, setCanManage] = useState(false);

  const load = async () => {
    setLoading(true); setError(null);
    try {
      const [list, sum, emps] = await Promise.all([
        A.fetchAttendance({ page: 1, pageSize: 20 }),
        A.fetchAttendanceSummary(),
        fetchEmployees({ pageSize: 100 }),
      ]);
      setRecords(list.data);
      setSummary(sum);
      setEmployees(emps.data.map((e) => ({ id: e.id, name: `${e.user.firstName} ${e.user.lastName}` })));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load attendance';
      if (msg.toLowerCase().includes('unauth') || msg.toLowerCase().includes('invalid token')) {
        window.location.href = '/login';
        return;
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);
  useEffect(() => { void fetchMe().then((user) => setCanManage(user.role === 'org_admin' || user.permissions.includes('attendance.manage'))).catch(() => setCanManage(false)); }, []);

  const correct = async (id: string) => {
    const reason = window.prompt('Reason for attendance correction (required):');
    if (!reason || reason.trim().length < 3) {
      setMessage('A correction reason of at least 3 characters is required.');
      return;
    }
    setMessage(null);
    try {
      await A.updateAttendance(id, { reason: reason.trim() });
      setMessage('Attendance corrected successfully.');
      load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Correction failed';
      if (msg.toLowerCase().includes('unauth') || msg.toLowerCase().includes('invalid token')) {
        window.location.href = '/login';
        return;
      }
      if (msg.toLowerCase().includes('forbidden')) {
        setMessage('You do not have permission to correct attendance.');
        return;
      }
      setMessage(msg);
    }
  };

  const action = async (fn: AsyncAction, ok: string) => {
    if (!employeeId) return;
    setMessage(null);
    try { await fn(); setMessage(ok); load(); }
    catch (err) {
      const msg = err instanceof Error ? err.message : 'Action failed';
      if (msg.toLowerCase().includes('unauth') || msg.toLowerCase().includes('invalid token')) {
        window.location.href = '/login';
        return;
      }
      setMessage(msg);
    }
  };


  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Attendance</h1>
        <p className="mt-1 text-sm text-slate-500">Track daily check-ins, check-outs, and attendance status.</p>
      </div>


      {summary && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ['Present', summary.present],
            ['Late', summary.late],
            ['Not checked in', summary.notCheckedIn],
            ['Total employees', summary.totalEmployees],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-card">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{label}</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">{value}</p>
            </div>
          ))}
        </div>
      )}
      {canManage && <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
        <h2 className="mb-4 text-base font-semibold text-slate-900">Quick actions</h2>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <select className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} aria-label="Employee">
            <option value="">Select employee</option>
            {employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.name}</option>)}
          </select>
          <Button onClick={() => action(() => A.checkIn({ employeeId, source: 'MANUAL' }), 'Checked in successfully')} disabled={!employeeId}>Check in</Button>
          <Button variant="outline" onClick={() => action(() => A.checkOut({ employeeId }), 'Checked out successfully')} disabled={!employeeId}>Check out</Button>
        </div>
        {message && <div className="mt-3 text-sm text-slate-600">{message}</div>}
      </div>}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
        <h2 className="mb-1 text-base font-semibold text-slate-900">Photo and location attendance</h2>
        <p className="mb-4 text-sm text-slate-500">Capture a live photo and current location before submitting your punch.</p>
        <AttendanceProofCapture employeeId={employeeId || undefined} onComplete={() => { setMessage('Attendance proof submitted successfully.'); void load(); }} />
      </div>
      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
        <div className="border-b border-slate-200 px-4 py-3">
          <h2 className="text-base font-semibold text-slate-900">Recent attendance</h2>
        </div>
        {loading ? <div className="px-4 py-8 text-sm text-slate-500">Loading…</div> : records.length === 0 ? <div className="px-4 py-8 text-sm text-slate-500">No attendance records found.</div> : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Check in</th>
                  <th className="px-4 py-3">Check out</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Late (min)</th>
                   <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((record) => (
                  <tr key={record.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">{record.employeeProfile?.user ? `${record.employeeProfile.user.firstName} ${record.employeeProfile.user.lastName}` : record.employeeProfileId}</td>
                    <td className="px-4 py-3">{record.date.slice(0, 10)}</td>
                    <td className="px-4 py-3">{record.checkInAt ? new Date(record.checkInAt).toLocaleTimeString() : '—'}</td>
                    <td className="px-4 py-3">{record.checkOutAt ? new Date(record.checkOutAt).toLocaleTimeString() : '—'}</td>
                    <td className="px-4 py-3"><Badge variant={record.status === 'PRESENT' ? 'success' : record.status === 'LATE' ? 'warning' : 'default'}>{record.status.replace(/_/g, ' ')}</Badge></td>
                    <td className="px-4 py-3">{record.lateMinutes}</td>
                    <td className="px-4 py-3">
                      <Button variant="ghost" size="sm" onClick={() => correct(record.id)}>
                        Correct
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

