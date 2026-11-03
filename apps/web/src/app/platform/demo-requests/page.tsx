'use client';

import { useEffect, useState } from 'react';
import * as P from '@/lib/platform';

export default function PlatformDemoRequestsPage() {
  const [requests, setRequests] = useState<P.PlatformDemoRequest[]>([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setRequests(await P.fetchDemoRequests());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load demo requests');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const updateStatus = async (id: string, next: string) => {
    try {
      await P.updateDemoRequestStatus(id, next);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status');
    }
  };

  const filtered = requests.filter((r) => !status || r.status === status);

  if (loading) return <div className="text-sm text-slate-500">Loading demo requests…</div>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Demo requests</h1>
      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
        <option value="">All statuses</option>
        <option value="NEW">New</option>
        <option value="REVIEWED">Reviewed</option>
        <option value="CONVERTED">Converted</option>
        <option value="REJECTED">Rejected</option>
      </select>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
        {filtered.length === 0 ? <div className="px-4 py-8 text-sm text-slate-500">No demo requests.</div> : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Company</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">{r.name}</td>
                    <td className="px-4 py-3">{r.email}</td>
                    <td className="px-4 py-3">{r.company}</td>
                    <td className="px-4 py-3">{r.status}</td>
                    <td className="px-4 py-3">
                      <select value={r.status} onChange={(e) => updateStatus(r.id, e.target.value)} className="rounded border border-slate-200 px-2 py-1 text-xs">
                        <option value="NEW">New</option>
                        <option value="REVIEWED">Reviewed</option>
                        <option value="CONVERTED">Converted</option>
                        <option value="REJECTED">Rejected</option>
                      </select>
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
