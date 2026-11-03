'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import * as P from '@/lib/platform';

export default function AcceptPlatformInvitationPage() {
  const router = useRouter();
  const [token, setToken] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    const hash = window.location.hash || '';
    const params = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
    const t = params.get('token') || '';
    if (t) {
      setToken(t);
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    (async () => {
      if (!t) {
        setInvalid(true);
        setLoading(false);
        return;
      }
      try {
        const info = await P.validatePlatformAdminInvitation(t);
        setEmail(info.email);
        setRole(info.role.name);
      } catch (err) {
        setInvalid(true);
        setError(err instanceof Error ? err.message : 'Invalid invitation');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await P.acceptPlatformAdminInvitation({ token, password, confirmPassword });
      setSuccess('Platform administrator account created. You can now log in.');
      setTimeout(() => router.push('/login'), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to accept invitation');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">Validating invitation...</div>;
  if (invalid) return <div className="flex min-h-screen items-center justify-center text-sm text-red-700">{error || 'Invalid or expired invitation.'}</div>;

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
      <form onSubmit={submit} className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-card">
        <h1 className="text-2xl font-semibold text-slate-900">Accept platform invitation</h1>
        <p className="text-sm text-slate-600">Invited email: {email}</p>
        <p className="text-sm text-slate-600">Role: {role}</p>
        {error && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
        {success && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{success}</div>}
        <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" required />
        <input type="password" placeholder="Confirm password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" required />
        <button disabled={submitting} className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">{submitting ? 'Creating account...' : 'Accept invitation'}</button>
      </form>
    </div>
  );
}
