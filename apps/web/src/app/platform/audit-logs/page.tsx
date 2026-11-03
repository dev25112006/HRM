'use client';

import { useEffect, useState } from 'react';
import * as P from '@/lib/platform';

export default function PlatformAuditLogsPage() {
  const [logs, setLogs] = useState<P.PlatformAuditLog[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await P.fetchAuditLogs({ search, page: 1, pageSize: 50 });
      setLogs(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load audit logs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  if (loading) return <div className="text-sm text-slate-500">Loading audit logs…</div>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Audit logs</h1>
      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      <div className="flex gap-3">
        <input placeholder="Search action or entity" value={search} onChange={(e) => setSearch(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
        <button onClick={load} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white">Search</button>
      </div>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
        {logs.length === 0 ? <div className="px-4 py-8 text-sm text-slate-500">No audit logs.</div> : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr><th className="px-4 py-3">Action</th><th className="px-4 py-3">Entity</th><th className="px-4 py-3">Entity ID</th><th className="px-4 py-3">Time</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">{l.action}</td>
                    <td className="px-4 py-3">{l.entityType}</td>
                    <td className="px-4 py-3">{l.entityId}</td>
                    <td className="px-4 py-3">{l.createdAt.slice(0, 19).replace('T', ' ')}</td>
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
