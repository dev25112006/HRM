'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import * as P from '@/lib/platform';

export default function PlatformOrganizationsPage() {
  const [organizations, setOrganizations] = useState<P.PlatformOrganization[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [planKey, setPlanKey] = useState('');
  const [provisioning, setProvisioning] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await P.fetchPlatformOrganizations({});
      setOrganizations(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load organizations');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = organizations.filter((o) => {
    const q = search.toLowerCase();
    const matchesSearch = !q || o.name.toLowerCase().includes(q) || o.slug.toLowerCase().includes(q);
    const matchesStatus = !status || o.status === status;
    return matchesSearch && matchesStatus;
  });

  const provision = async (e: React.FormEvent) => {
    e.preventDefault();
    setProvisioning(true);
    setError(null);
    setMessage(null);
    try {
      const result = await P.provisionOrganization({ name, adminEmail, planKey: planKey || undefined });
      setMessage(`Organization provisioned. Invitation token: ${result.invitationToken ?? 'not returned'}`);
      setName('');
      setAdminEmail('');
      setPlanKey('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Provisioning failed');
    } finally {
      setProvisioning(false);
    }
  };

  const changeStatus = async (id: string, next: string) => {
    if (!confirm(`Change organization status to ${next}?`)) return;
    try {
      await P.updateOrganizationStatus(id, next);
      setMessage('Organization status updated.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed');
    }
  };

  if (loading) return <div className="text-sm text-slate-500">Loading organizationsâ€¦</div>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Organizations</h1>
      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      {message && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</div>}

      <form onSubmit={provision} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-card sm:grid-cols-4">
        <input placeholder="Organization name" value={name} onChange={(e) => setName(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" required />
        <input placeholder="Admin email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" required />
        <input placeholder="Plan key (optional)" value={planKey} onChange={(e) => setPlanKey(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
        <button disabled={provisioning} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">{provisioning ? 'Provisioningâ€¦' : 'Provision organization'}</button>
      </form>

      <div className="flex flex-wrap gap-3">
        <input placeholder="Search name or slug" value={search} onChange={(e) => setSearch(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="CLOSED">Closed</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
        {filtered.length === 0 ? <div className="px-4 py-8 text-sm text-slate-500">No organizations found.</div> : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Slug</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Members</th><th className="px-4 py-3">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">

                {filtered.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">{o.name}</td>
                    <td className="px-4 py-3">{o.slug}</td>
                    <td className="px-4 py-3">{o.status}</td>
                    <td className="px-4 py-3">{o._count?.memberships ?? 0}</td>
                    <td className="px-4 py-3 flex gap-2">
                      <Link href={`/platform/organizations/${o.id}`} className="text-blue-600 hover:underline">View</Link>
                      {o.status !== 'ACTIVE' && <button onClick={() => changeStatus(o.id, 'ACTIVE')} className="text-emerald-600">Activate</button>}
                      {o.status === 'ACTIVE' && <button onClick={() => changeStatus(o.id, 'SUSPENDED')} className="text-amber-600">Suspend</button>}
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
