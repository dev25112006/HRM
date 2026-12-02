'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AuthError, changeFirstLoginPassword, fetchMe } from '@/lib/auth';
import { useAuth } from '@/lib/use-auth';
import { BrandLogo } from '@/components/branding/BrandLogo';

export default function FirstLoginPasswordPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (password !== confirmPassword) { setError('The new passwords do not match.'); return; }
    setSaving(true); setError('');
    try {
      await changeFirstLoginPassword(currentPassword, password, confirmPassword);
      const current = await fetchMe();
      const destination = current.role === 'platform_admin' ? '/platform' : current.role === 'employee' ? '/employee/dashboard' : current.role === 'hr_manager' ? '/hr/dashboard' : '/dashboard';
      router.replace(destination);
    } catch (cause) {
      setError(cause instanceof AuthError ? cause.message : 'Unable to change your password. Please try again.');
    } finally { setSaving(false); }
  };

  if (loading || !user) return <main className="mx-auto max-w-lg p-6"><div aria-busy="true" className="h-72 animate-pulse rounded-xl bg-muted" /></main>;

  return <main className="mx-auto max-w-lg px-4 py-12 sm:py-20">
    <form onSubmit={submit} className="space-y-5 rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
      <div><div className="-mx-6 -mt-6 mb-5 rounded-t-2xl bg-sidebar px-6 py-4 text-sidebar-foreground sm:-mx-8 sm:-mt-8 sm:px-8"><BrandLogo className="h-11 w-44" /></div><h1 className="mt-3 text-2xl font-semibold tracking-tight">Set a new password</h1><p className="mt-2 text-sm text-muted-foreground">For account security, change your temporary password before continuing to your workspace.</p></div>
      {error && <p role="alert" className="rounded-lg border border-danger/30 bg-muted p-3 text-sm">{error}</p>}
      <label className="block text-sm font-medium">Temporary password<input required autoComplete="current-password" type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className="mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2.5" /></label>
      <label className="block text-sm font-medium">New password<input required minLength={12} autoComplete="new-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2.5" /><span className="mt-1 block text-xs text-muted-foreground">Use at least 12 characters.</span></label>
      <label className="block text-sm font-medium">Confirm new password<input required minLength={12} autoComplete="new-password" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2.5" /></label>
      <button disabled={saving} className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60">{saving ? 'Saving…' : 'Change password and continue'}</button>
    </form>
  </main>;
}
