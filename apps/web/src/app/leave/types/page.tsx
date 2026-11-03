'use client';

import { useEffect, useState } from 'react';

import { Badge } from '@/components/ui/Badge';

import { Button } from '@/components/ui/Button';

import * as L from '@/lib/leave';

const emptyForm = { code: '', name: '', description: '', paid: true, annualEntitlementDays: 0, carryForwardDays: 0, maxConsecutiveDays: '', advanceNoticeDays: 0, requiresDocument: false, isActive: true };

export default function LeaveTypesPage() {

  const [types, setTypes] = useState<L.LeaveType[]>([]);

  const [form, setForm] = useState<typeof emptyForm>(emptyForm);

  const [editingId, setEditingId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);

  const [saving, setSaving] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const [message, setMessage] = useState<string | null>(null);

  const load = async () => { setLoading(true); setError(null); try { const res = await L.fetchLeaveTypes({ includeInactive: true, pageSize: 100 }); setTypes(res.data); } catch (err) { const msg = err instanceof Error ? err.message : 'Failed to load'; if (msg.toLowerCase().includes('unauth') || msg.toLowerCase().includes('invalid token')) { window.location.href = '/login'; return; } setError(msg); } finally { setLoading(false); } };

  useEffect(() => { load(); }, []);

  const submit = async (e: React.FormEvent) => {

    e.preventDefault(); setSaving(true); setError(null); setMessage(null);

    const payload: Record<string, unknown> = { code: form.code, name: form.name, description: form.description || undefined, paid: form.paid, annualEntitlementDays: Number(form.annualEntitlementDays), carryForwardDays: Number(form.carryForwardDays), maxConsecutiveDays: form.maxConsecutiveDays === '' ? null : Number(form.maxConsecutiveDays), advanceNoticeDays: Number(form.advanceNoticeDays), requiresDocument: form.requiresDocument, isActive: form.isActive };

    try { if (editingId) { await L.updateLeaveType(editingId, payload); setMessage('Leave type updated.'); } else { await L.createLeaveType(payload); setMessage('Leave type created.'); } setForm(emptyForm); setEditingId(null); load(); } catch (err) { setError(err instanceof Error ? err.message : 'Save failed'); } finally { setSaving(false); }

  };

  const edit = (t: L.LeaveType) => { setEditingId(t.id); setForm({ code: t.code, name: t.name, description: t.description ?? '', paid: t.paid, annualEntitlementDays: t.annualEntitlementDays, carryForwardDays: t.carryForwardDays, maxConsecutiveDays: t.maxConsecutiveDays == null ? '' : String(t.maxConsecutiveDays), advanceNoticeDays: t.advanceNoticeDays, requiresDocument: t.requiresDocument, isActive: t.isActive }); };

  const remove = async (id: string) => { if (!confirm('Deactivate this leave type?')) return; try { await L.deleteLeaveType(id); setMessage('Leave type deactivated.'); load(); } catch (err) { setError(err instanceof Error ? err.message : 'Delete failed'); } };

  if (loading) return <div className="px-4 py-8 text-sm text-slate-500">LoadingÃ¢â‚¬Â¦</div>;

  return (

    <div className="space-y-6">

      <div><h1 className="text-2xl font-semibold tracking-tight text-slate-900">Leave types</h1><p className="mt-1 text-sm text-slate-500">Configure supported leave types.</p></div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      {message && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</div>}

      <form onSubmit={submit} className="grid gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-card sm:grid-cols-2">

        <input placeholder="Code" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" required />

        <input placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" required />

        <input placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2 text-sm sm:col-span-2" />

        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.paid} onChange={(e) => setForm({ ...form, paid: e.target.checked })} /> Paid</label>

        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.requiresDocument} onChange={(e) => setForm({ ...form, requiresDocument: e.target.checked })} /> Requires document</label>

        <input type="number" placeholder="Annual entitlement" value={form.annualEntitlementDays} onChange={(e) => setForm({ ...form, annualEntitlementDays: Number(e.target.value) })} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />

        <input type="number" placeholder="Carry forward" value={form.carryForwardDays} onChange={(e) => setForm({ ...form, carryForwardDays: Number(e.target.value) })} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />

        <input type="number" placeholder="Max consecutive days" value={form.maxConsecutiveDays} onChange={(e) => setForm({ ...form, maxConsecutiveDays: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />

        <input type="number" placeholder="Advance notice days" value={form.advanceNoticeDays} onChange={(e) => setForm({ ...form, advanceNoticeDays: Number(e.target.value) })} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />

        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Active</label>

        <div className="sm:col-span-2 flex gap-2">

          <Button type="submit" disabled={saving}>{saving ? 'SavingÃ¢â‚¬Â¦' : editingId ? 'Update type' : 'Create type'}</Button>

          {editingId && <Button type="button" variant="outline" onClick={() => { setEditingId(null); setForm(emptyForm); }}>Cancel edit</Button>}

        </div>

      </form>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">

        {types.length === 0 ? (

          <div className="px-4 py-8 text-sm text-slate-500">No leave types found.</div>

        ) : (

          <div className="overflow-x-auto">

            <table className="min-w-full text-left text-sm">

              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">

                <tr><th className="px-4 py-3">Code</th><th className="px-4 py-3">Name</th><th className="px-4 py-3">Entitlement</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Actions</th></tr>

              </thead>

              <tbody className="divide-y divide-slate-100">

                {types.map((t) => (

                  <tr key={t.id} className="hover:bg-slate-50/60">

                    <td className="px-4 py-3">{t.code}</td>

                    <td className="px-4 py-3">{t.name}</td>

                    <td className="px-4 py-3">{Number(t.annualEntitlementDays)}</td>

                    <td className="px-4 py-3"><Badge variant={t.isActive ? 'success' : 'default'}>{t.isActive ? 'Active' : 'Inactive'}</Badge></td>

                    <td className="px-4 py-3 flex gap-2">

                      <Button variant="outline" size="sm" onClick={() => edit(t)}>Edit</Button>

                      {t.isActive && <Button variant="outline" size="sm" onClick={() => remove(t.id)}>Deactivate</Button>}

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

