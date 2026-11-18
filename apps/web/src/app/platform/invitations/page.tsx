'use client';

import { useEffect, useState } from 'react';
import * as P from '@/lib/platform';

export default function PlatformInvitationsPage() {
  const [invitations, setInvitations] = useState<P.PlatformInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const invs = await P.fetchPlatformInvitations();
      setInvitations(invs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load invitations');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const revoke = async (id: string) => {
    if (!confirm('Revoke this invitation?')) return;
    try {
      await P.revokePlatformInvitation(id, 'Revoked by platform admin');
      setMessage('Invitation revoked.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke invitation');
    }
  };

  if (loading) return <div className="text-sm text-slate-500">Loading invitations…</div>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Member invitation history</h1>
      <p className="text-sm text-slate-600">Employee and HR member invitations remain available through employee management. The primary Organization Admin is created through paid customer provisioning.</p>
      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      {message && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</div>}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
        {invitations.length === 0 ? <div className="px-4 py-8 text-sm text-slate-500">No invitations.</div> : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr><th className="px-4 py-3">Email</th><th className="px-4 py-3">Organization</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Expires</th><th className="px-4 py-3">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invitations.map((i) => (
                  <tr key={i.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">{i.email}</td>
                    <td className="px-4 py-3">{i.organization?.name ?? i.organizationId}</td>
                    <td className="px-4 py-3">{i.status}</td>
                    <td className="px-4 py-3">{i.expiresAt.slice(0, 10)}</td>
                    <td className="px-4 py-3">{i.status === 'PENDING' && <button onClick={() => revoke(i.id)} className="text-red-600">Revoke</button>}</td>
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
