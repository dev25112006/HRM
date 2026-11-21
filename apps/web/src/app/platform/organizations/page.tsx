'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import * as P from '@/lib/platform';

export default function PlatformOrganizationsPage() {
  const [organizations, setOrganizations] = useState<P.PlatformOrganization[]>([]);
  const [meta, setMeta] = useState({ page: 1, pageSize: 25, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [appliedStatus, setAppliedStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await P.fetchPlatformOrganizations({
        page,
        limit: meta.pageSize,
        search: appliedSearch || undefined,
        status: appliedStatus || undefined,
      });
      setOrganizations(result.data);
      setMeta(result.meta);
      setPage(result.meta.page);
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Failed to load organizations.'); }
    finally { setLoading(false); }
  }, [appliedSearch, appliedStatus, meta.pageSize, page]);

  useEffect(() => { void load(); }, [load]);

  const applyFilters = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAppliedSearch(search.trim());
    setAppliedStatus(status);
    setPage(1);
  };

  const clearFilters = () => {
    setSearch('');
    setStatus('');
    setAppliedSearch('');
    setAppliedStatus('');
    setPage(1);
  };

  const changeStatus = async (id: string, next: 'ACTIVE' | 'SUSPENDED') => {
    if (!confirm(`Change organization status to ${next}?`)) return;
    try { await P.updateOrganizationStatus(id, next); setMessage('Organization status updated.'); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Status update failed.'); }
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Organizations</h1>
        <Link href="/platform/provisioning" className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Paid customer provisioning</Link>
      </div>
      {error && <p role="alert" className="rounded-lg border border-border bg-muted p-3 text-sm">{error} <button onClick={() => { void load(); }} className="ml-2 underline">Retry</button></p>}
      {message && <p role="status" className="rounded-lg border border-border bg-muted/50 p-3 text-sm">{message}</p>}

      <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-xs text-muted-foreground">Search name or slug
          <input aria-label="Search organizations" placeholder="Search name or slug" value={search} onChange={(event) => setSearch(event.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground" />
        </label>
        <label className="grid gap-1 text-xs text-muted-foreground">Status
          <select aria-label="Filter by organization status" value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground">
            <option value="">All statuses</option><option value="PENDING_PROVISIONING">Pending account provisioning</option><option value="ACTIVE">Active</option><option value="SUSPENDED">Suspended</option><option value="CLOSED">Closed</option>
          </select>
        </label>
        <button type="submit" className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Apply filters</button>
        <button type="button" onClick={clearFilters} className="rounded-lg border border-border px-4 py-2 text-sm font-medium">Clear</button>
      </form>

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        {loading ? <div className="h-40 animate-pulse bg-muted" aria-label="Loading organizations" /> : error ? (
          <p className="px-4 py-8 text-sm text-muted-foreground">Organization results are unavailable. Retry the request to continue.</p>
        ) : organizations.length === 0 ? (
          <p className="px-4 py-8 text-sm text-muted-foreground">{appliedSearch || appliedStatus ? 'No organizations match these filters.' : 'No organizations found.'}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-muted text-xs uppercase tracking-wider text-muted-foreground"><tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Slug</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Members</th><th className="px-4 py-3">Actions</th></tr></thead>
              <tbody className="divide-y divide-border">{organizations.map((organization) => (
                <tr key={organization.id} className="hover:bg-muted/50">
                  <td className="px-4 py-3">{organization.name}</td><td className="px-4 py-3">{organization.slug}</td><td className="px-4 py-3">{organization.status.replaceAll('_', ' ')}</td><td className="px-4 py-3">{organization._count?.memberships ?? 0}</td>
                  <td className="flex gap-3 px-4 py-3"><Link href={`/platform/organizations/${organization.id}`} className="text-primary hover:underline">View</Link>{organization.status === 'SUSPENDED' && <button onClick={() => changeStatus(organization.id, 'ACTIVE')} className="font-medium text-primary">Activate</button>}{organization.status === 'ACTIVE' && <button onClick={() => changeStatus(organization.id, 'SUSPENDED')} className="font-medium text-muted-foreground">Suspend</button>}</td>
                </tr>
              ) )}</tbody>
            </table>
          </div>
        )}
      </div>

      <nav aria-label="Organization pages" className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="text-muted-foreground">{meta.total} organizations · Page {meta.page} of {meta.totalPages}</p>
        <div className="flex gap-2">
          <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={loading || page <= 1} className="rounded-lg border border-border px-3 py-2 disabled:opacity-50">Previous</button>
          <button type="button" onClick={() => setPage((current) => Math.min(meta.totalPages, current + 1))} disabled={loading || page >= meta.totalPages} className="rounded-lg border border-border px-3 py-2 disabled:opacity-50">Next</button>
        </div>
      </nav>
    </section>
  );
}
