'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/http';

interface Candidate {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  currentTitle: string | null;
  isActive: boolean;
}

interface CandidateResult {
  items: Candidate[];
  total: number;
}

function messageFrom(body: unknown, fallback: string): string {
  if (typeof body === 'object' && body !== null && 'message' in body) {
    const message = (body as { message?: unknown }).message;
    if (typeof message === 'string') return message;
    if (Array.isArray(message)) return message.join(', ');
  }
  return fallback;
}

export default function RecruitmentCandidatesPage() {
  const [result, setResult] = useState<CandidateResult>({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '', currentTitle: '' });

  const load = useCallback(async () => {
    setError('');
    try {
      const response = await apiFetch('/recruitment/candidates?page=1&pageSize=100');
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(messageFrom(body, `Request failed (${response.status})`));
      setResult(body as CandidateResult);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load candidates.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function edit(candidate: Candidate) {
    setEditingId(candidate.id);
    setForm({
      firstName: candidate.firstName,
      lastName: candidate.lastName,
      email: candidate.email,
      phone: candidate.phone ?? '',
      currentTitle: candidate.currentTitle ?? '',
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await apiFetch(
        editingId ? `/recruitment/candidates/${editingId}` : '/recruitment/candidates',
        {
          method: editingId ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...form,
            phone: form.phone || undefined,
            currentTitle: form.currentTitle || undefined,
          }),
        },
      );
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(messageFrom(body, `Request failed (${response.status})`));
      setForm({ firstName: '', lastName: '', email: '', phone: '', currentTitle: '' });
      setEditingId(null);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to save candidate.');
    } finally {
      setBusy(false);
    }
  }

  async function archive(candidate: Candidate) {
    if (!window.confirm(`Archive ${candidate.firstName} ${candidate.lastName}?`)) return;
    setBusy(true);
    setError('');
    try {
      const response = await apiFetch(`/recruitment/candidates/${candidate.id}`, { method: 'DELETE' });
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(messageFrom(body, `Request failed (${response.status})`));
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to archive candidate.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">Candidates</h1>
        <p className="mt-1 text-sm text-slate-500">Organization-scoped candidate profiles.</p>
      </header>

      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <form onSubmit={submit} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
        <h2 className="sm:col-span-2 text-base font-semibold">{editingId ? 'Update candidate' : 'Add candidate'}</h2>
        {([
          ['firstName', 'First name'],
          ['lastName', 'Last name'],
          ['email', 'Email'],
          ['phone', 'Phone'],
          ['currentTitle', 'Current title'],
        ] as const).map(([key, label]) => (
          <label key={key} className="grid gap-1 text-sm text-slate-700">
            {label}
            <input
              required={key === 'firstName' || key === 'lastName' || key === 'email'}
              type={key === 'email' ? 'email' : 'text'}
              value={form[key]}
              onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
              className="rounded-md border border-slate-300 px-3 py-2"
            />
          </label>
        ))}
        <div className="flex items-end gap-2 sm:col-span-2">
          <button disabled={busy} className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
            {busy ? 'Saving…' : editingId ? 'Save changes' : 'Add candidate'}
          </button>
          {editingId && (
            <button type="button" onClick={() => setEditingId(null)} className="rounded-md border px-4 py-2 text-sm">
              Cancel
            </button>
          )}
        </div>
      </form>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-semibold text-slate-900">Candidate directory ({result.total})</h2>
        </div>
        {loading ? <p className="p-5 text-sm text-slate-500">Loading candidates…</p> : result.items.length === 0 ? (
          <p className="p-5 text-sm text-slate-500">No candidates found.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {result.items.map((candidate) => (
              <li key={candidate.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium text-slate-900">{candidate.firstName} {candidate.lastName}</p>
                  <p className="text-sm text-slate-500">{candidate.email}{candidate.currentTitle ? ` · ${candidate.currentTitle}` : ''}</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => edit(candidate)} className="rounded-md border px-3 py-1.5 text-sm">Edit</button>
                  <button type="button" disabled={busy} onClick={() => void archive(candidate)} className="rounded-md border border-red-200 px-3 py-1.5 text-sm text-red-700 disabled:opacity-50">Archive</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
