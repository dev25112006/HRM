'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/http';
import { fetchMe, type AuthUser } from '@/lib/auth';

type AccessRow = { userId: string; accountAccessStatus: 'ACTIVE' | 'BLOCKED'; blockedAt: string | null; blockingReason: string | null; blockedBy: { firstName: string; lastName: string } | null; role: { key: string; name: string } | null; user: { firstName: string; lastName: string; email: string; employeeProfiles: { employmentRecords: { employmentStatus: string | null }[] }[] } };
type HistoryRow = { id: string; action: 'BLOCK' | 'UNBLOCK'; reason: string | null; createdAt: string; actorUser: { firstName: string; lastName: string }; targetUser: { firstName: string; lastName: string; email: string } };

export function AccountAccessPanel() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [rows, setRows] = useState<AccessRow[]>([]);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [target, setTarget] = useState<AccessRow | null>(null);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const canManage = user?.role === 'org_admin' || user?.role === 'hr_manager';

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [accessResponse, historyResponse] = await Promise.all([apiFetch('/account-access'), apiFetch('/account-access/history')]);
      if (!accessResponse.ok || !historyResponse.ok) throw new Error('You do not have permission to view account access, or the service is unavailable.');
      setRows(await accessResponse.json()); setHistory(await historyResponse.json());
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load account access.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void fetchMe().then(setUser).catch(() => setError('Please sign in to manage account access.')); }, []);
  useEffect(() => { if (canManage) void load(); }, [canManage, load]);

  const submit = async () => {
    if (!target) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const blocked = target.accountAccessStatus === 'BLOCKED';
      const response = await apiFetch(`/account-access/${target.userId}/${blocked ? 'unblock' : 'block'}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: blocked ? undefined : JSON.stringify({ reason }) });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(typeof body?.message === 'string' ? body.message : 'Unable to update account access.');
      setMessage(blocked ? 'Account access restored.' : 'Account blocked. Existing sessions were revoked.'); setTarget(null); setReason(''); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update account access.'); }
    finally { setBusy(false); }
  };

  if (!canManage) return <section className="rounded-xl border border-border bg-card p-6"><h1 className="text-xl font-semibold">Account access</h1><p className="mt-2 text-sm text-muted-foreground">Only organization administrators and HR managers can access this area.</p></section>;

  return <section className="space-y-5">
    <div><h1 className="text-2xl font-semibold">Account access management</h1><p className="mt-1 text-sm text-muted-foreground">Block or restore organization access without changing employment records or employee history.</p></div>
    {message && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}{error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {loading ? <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">Loading account access…</p> : <div className="overflow-x-auto rounded-xl border border-border bg-card"><table className="w-full text-left text-sm"><thead className="bg-muted/50 text-xs uppercase text-muted-foreground"><tr>{['Employee', 'Email', 'Role', 'Employment', 'Access', 'Blocked date', 'Blocked by', 'Reason', 'Action'].map((head) => <th key={head} className="px-3 py-3">{head}</th>)}</tr></thead><tbody>{rows.map((row) => { const canChange = user?.role === 'org_admin' || (user?.role === 'hr_manager' && row.role?.key === 'employee'); const employment = row.user.employeeProfiles[0]?.employmentRecords[0]?.employmentStatus ?? '—'; return <tr key={row.userId} className="border-t border-border"><td className="px-3 py-3 font-medium">{row.user.firstName} {row.user.lastName}</td><td className="px-3 py-3">{row.user.email}</td><td className="px-3 py-3">{row.role?.name ?? row.role?.key}</td><td className="px-3 py-3">{employment}</td><td className="px-3 py-3"><span className={row.accountAccessStatus === 'BLOCKED' ? 'rounded-full bg-red-100 px-2 py-1 text-xs text-red-700' : 'rounded-full bg-emerald-100 px-2 py-1 text-xs text-emerald-700'}>{row.accountAccessStatus}</span></td><td className="px-3 py-3">{row.blockedAt ? new Date(row.blockedAt).toLocaleString() : '—'}</td><td className="px-3 py-3">{row.blockedBy ? `${row.blockedBy.firstName} ${row.blockedBy.lastName}` : '—'}</td><td className="max-w-48 px-3 py-3">{row.blockingReason ?? '—'}</td><td className="px-3 py-3">{canChange && <button type="button" onClick={() => setTarget(row)} className="rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted">{row.accountAccessStatus === 'BLOCKED' ? 'Unblock' : 'Block'}</button>}</td></tr>; })}{rows.length === 0 && <tr><td colSpan={9} className="px-4 py-8 text-center text-muted-foreground">No manageable accounts found.</td></tr>}</tbody></table></div>}
    <div className="rounded-xl border border-border bg-card p-5"><h2 className="font-semibold">Account access history</h2>{history.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">No account access changes yet.</p> : <ul className="mt-3 divide-y divide-border">{history.map((entry) => <li key={entry.id} className="py-3 text-sm"><span className="font-medium">{entry.targetUser.firstName} {entry.targetUser.lastName}</span> — {entry.action.toLowerCase()} by {entry.actorUser.firstName} {entry.actorUser.lastName}<span className="ml-2 text-xs text-muted-foreground">{new Date(entry.createdAt).toLocaleString()}</span>{entry.reason && <p className="mt-1 text-muted-foreground">Reason: {entry.reason}</p>}</li>)}</ul>}</div>
    {target && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"><div role="dialog" aria-modal="true" aria-labelledby="account-access-title" className="w-full max-w-md rounded-xl border border-border bg-card p-5 shadow-xl"><h2 id="account-access-title" className="text-lg font-semibold">{target.accountAccessStatus === 'BLOCKED' ? 'Restore account access?' : 'Block account access?'}</h2><p className="mt-2 text-sm text-muted-foreground">{target.user.firstName} {target.user.lastName} ({target.user.email})</p>{target.accountAccessStatus === 'BLOCKED' ? <p className="mt-3 text-sm">They will be able to sign in again and their organization membership and employment history will remain unchanged.</p> : <label className="mt-4 block text-sm font-medium">Reason<textarea autoFocus value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} minLength={3} rows={3} className="mt-1 w-full rounded-lg border border-border bg-background p-3" required /></label>}<div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => { setTarget(null); setReason(''); }} className="rounded-lg border border-border px-4 py-2 text-sm">Cancel</button><button type="button" disabled={busy || (target.accountAccessStatus === 'ACTIVE' && reason.trim().length < 3)} onClick={() => void submit()} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-50">{busy ? 'Saving…' : target.accountAccessStatus === 'BLOCKED' ? 'Restore access' : 'Confirm block'}</button></div></div></div>}
  </section>;
}
