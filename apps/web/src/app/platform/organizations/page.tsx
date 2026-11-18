'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import * as P from '@/lib/platform';

export default function PlatformOrganizationsPage() {
  const [organizations, setOrganizations] = useState<P.PlatformOrganization[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = async () => {
    setLoading(true); setError('');
    try { setOrganizations(await P.fetchPlatformOrganizations({})); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Failed to load organizations.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  const filtered = useMemo(() => organizations.filter((organization) => {
    const query = search.toLowerCase();
    return (!query || organization.name.toLowerCase().includes(query) || organization.slug.toLowerCase().includes(query)) && (!status || organization.status === status);
  }), [organizations, search, status]);

  const changeStatus = async (id: string, next: 'ACTIVE' | 'SUSPENDED') => {
    if (!confirm(`Change organization status to ${next}?`)) return;
    try { await P.updateOrganizationStatus(id, next); setMessage('Organization status updated.'); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Status update failed.'); }
  };

  return <section className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold tracking-tight">Organizations</h1><Link href="/platform/provisioning" className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Paid customer provisioning</Link></div>
    {error && <p role="alert" className="rounded-lg border border-border bg-muted p-3 text-sm">{error} <button onClick={() => { void load(); }} className="ml-2 underline">Retry</button></p>}
    {message && <p role="status" className="rounded-lg border border-border bg-muted/50 p-3 text-sm">{message}</p>}
    <div className="flex flex-wrap gap-3"><input aria-label="Search organizations" placeholder="Search name or slug" value={search} onChange={(event) => setSearch(event.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm" /><select aria-label="Filter by organization status" value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm"><option value="">All statuses</option><option value="PENDING_PROVISIONING">Pending account provisioning</option><option value="ACTIVE">Active</option><option value="SUSPENDED">Suspended</option><option value="CLOSED">Closed</option></select></div>
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">{loading ? <div className="h-40 animate-pulse bg-muted" /> : filtered.length === 0 ? <p className="px-4 py-8 text-sm text-muted-foreground">No organizations found.</p> : <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="bg-muted text-xs uppercase tracking-wider text-muted-foreground"><tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Slug</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Members</th><th className="px-4 py-3">Actions</th></tr></thead><tbody className="divide-y divide-border">{filtered.map((organization) => <tr key={organization.id} className="hover:bg-muted/50"><td className="px-4 py-3">{organization.name}</td><td className="px-4 py-3">{organization.slug}</td><td className="px-4 py-3">{organization.status.replaceAll('_', ' ')}</td><td className="px-4 py-3">{organization._count?.memberships ?? 0}</td><td className="flex gap-3 px-4 py-3"><Link href={`/platform/organizations/${organization.id}`} className="text-primary hover:underline">View</Link>{organization.status === 'SUSPENDED' && <button onClick={() => changeStatus(organization.id, 'ACTIVE')} className="font-medium text-primary">Activate</button>}{organization.status === 'ACTIVE' && <button onClick={() => changeStatus(organization.id, 'SUSPENDED')} className="font-medium text-muted-foreground">Suspend</button>}</td></tr>)}</tbody></table></div>}</div>
  </section>;
}
