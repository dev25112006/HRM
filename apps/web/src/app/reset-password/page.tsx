'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { AuthError, resetPassword } from '@/lib/auth';

export default function ResetPasswordPage() {
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fragment = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : window.location.hash;
    const value = new URLSearchParams(fragment).get('token') ?? new URLSearchParams(window.location.search).get('token') ?? '';
    setToken(value);
    // Strip both the fragment and legacy query token as soon as it is read.
    window.history.replaceState({}, document.title, '/reset-password');
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError('');
    if (password.length < 12) { setError('Use at least 12 characters for your new password.'); return; }
    if (password !== confirmation) { setError('The passwords do not match.'); return; }
    setLoading(true);
    try { await resetPassword(token, password, confirmation); setSuccess(true); setPassword(''); setConfirmation(''); }
    catch (cause) { setError(cause instanceof AuthError ? cause.message : 'This reset link is invalid or expired. Request a new one to continue.'); }
    finally { setLoading(false); }
  };

  return <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f8f7fc] px-5 py-12 text-slate-900">
    <meta name="referrer" content="no-referrer" />
    <div className="pointer-events-none absolute -left-20 top-10 h-80 w-80 rounded-full bg-violet-200/60 blur-[90px]" />
    <section className="relative w-full max-w-[460px] rounded-[26px] border border-white bg-white/95 p-7 shadow-[0_28px_90px_rgba(45,32,96,.13)] sm:p-10">
      <BrandMark />
      <p className="mt-9 text-xs font-bold uppercase tracking-[.16em] text-violet-600">Account security</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-[-.04em] text-[#171536]">Create a new password</h1>
      <p className="mt-2 text-sm leading-6 text-slate-500">Choose a strong password with at least 12 characters. Your active sessions will be signed out.</p>
      {error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {success ? <div className="mt-6 space-y-4"><p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">Your password has been updated. You can now sign in with your new password.</p><Link href="/login" className="flex h-12 items-center justify-center rounded-xl bg-gradient-to-r from-[#6742d1] to-[#8a4fe0] text-sm font-semibold text-white shadow-lg shadow-violet-200">Return to login</Link></div>
        : <form onSubmit={(event) => void submit(event)} className="mt-6 space-y-4">
          {!token && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">This reset link is missing or invalid. Request a new link from the login page.</p>}
          <label className="block text-sm font-semibold text-slate-700">New password<input type="password" autoComplete="new-password" minLength={12} required value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-100" /></label>
          <label className="block text-sm font-semibold text-slate-700">Confirm new password<input type="password" autoComplete="new-password" minLength={12} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="mt-2 h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-100" /></label>
          <button type="submit" disabled={!token || loading} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#6742d1] to-[#8a4fe0] text-sm font-semibold text-white shadow-lg shadow-violet-200 transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60">{loading ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"/>Updating…</> : 'Update password'}</button>
        </form>}
      {!success && <p className="mt-6 text-center text-sm text-slate-500">Back to <Link href="/login" className="font-semibold text-violet-700 hover:text-violet-900">login</Link></p>}
    </section>
  </main>;
}

function BrandMark() { return <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-gradient-to-br from-[#a989f2] to-[#656fe6] text-lg font-extrabold text-white shadow-lg shadow-violet-200">M</span><span><b className="block text-[17px] tracking-tight text-[#1d1941]">People Pilot</b><span className="text-[10px] font-medium text-slate-400">Human Resource Management</span></span></div>; }
