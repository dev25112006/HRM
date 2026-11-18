'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { apiFetch } from '@/lib/http';
import { fetchMe, type AuthUser } from '@/lib/auth';

type PersonalSettings = {
  firstName: string;
  lastName: string;
  phone: string;
  timeZone: string;
  locale: string;
  profilePhoto: string | null;
};
type EmployeeDetails = {
  employeeId: string;
  hireDate: string;
  employmentType: string;
  employmentStatus: string;
  department: { name: string } | null;
  designation: { name: string } | null;
  manager: { employeeId: string; user: { firstName: string; lastName: string } } | null;
};
type Draft = Pick<PersonalSettings, 'firstName' | 'lastName' | 'phone'> & { profilePhoto: string };

async function readJson<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = Array.isArray(body.message) ? body.message.join(', ') : typeof body.message === 'string' ? body.message : `Request failed (${response.status})`;
    throw new Error(message);
  }
  return body as T;
}

export default function ProfilePage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [personal, setPersonal] = useState<PersonalSettings | null>(null);
  const [employment, setEmployment] = useState<EmployeeDetails | null>(null);
  const [draft, setDraft] = useState<Draft>({ firstName: '', lastName: '', phone: '', profilePhoto: '' });
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [currentUser, settings] = await Promise.all([
        fetchMe(),
        apiFetch('/settings/personal').then(readJson<PersonalSettings>),
      ]);
      const employee = await apiFetch('/employees/me')
        .then(readJson<EmployeeDetails>)
        .catch(() => null);
      setUser(currentUser);
      setPersonal(settings);
      setEmployment(employee);
      setDraft({
        firstName: settings.firstName,
        lastName: settings.lastName,
        phone: settings.phone ?? '',
        profilePhoto: settings.profilePhoto ?? '',
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load your profile.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft.firstName.trim() || !draft.lastName.trim()) {
      setError('First name and last name are required.');
      return;
    }
    if (draft.profilePhoto && !/^https?:\/\//i.test(draft.profilePhoto)) {
      setError('Profile photo must use an HTTP or HTTPS URL.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const updated = await readJson<PersonalSettings>(await apiFetch('/settings/personal', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...draft, firstName: draft.firstName.trim(), lastName: draft.lastName.trim() }),
      }));
      setPersonal(updated);
      setDraft({ firstName: updated.firstName, lastName: updated.lastName, phone: updated.phone ?? '', profilePhoto: updated.profilePhoto ?? '' });
      setUser((previous) => previous ? { ...previous, firstName: updated.firstName, lastName: updated.lastName, avatarUrl: updated.profilePhoto } : previous);
      setEditing(false);
      setNotice('Profile changes saved.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save profile changes.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div aria-busy="true" className="space-y-4"><div className="h-32 animate-pulse rounded-2xl bg-muted" /><div className="h-56 animate-pulse rounded-2xl bg-muted" /></div>;
  if (!user || !personal) return <section className="rounded-2xl border border-border bg-card p-6"><h1 className="text-2xl font-bold">My Profile</h1><p role="alert" className="mt-3 text-sm text-red-700">{error || 'Profile unavailable.'}</p><button type="button" onClick={() => void load()} className="mt-4 rounded-lg border border-border px-3 py-2 text-sm">Retry</button></section>;

  const fullName = `${personal.firstName} ${personal.lastName}`.trim();
  return <div className="mx-auto max-w-5xl space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm font-medium text-indigo-600">{user.role?.replaceAll('_', ' ') ?? 'Member'} profile</p><h1 className="mt-1 text-2xl font-bold tracking-tight">My Profile</h1><p className="mt-1 text-sm text-muted-foreground">Personal details are editable; employment and organization details remain read-only.</p></div>{!editing && <button type="button" onClick={() => { setNotice(''); setError(''); setEditing(true); }} className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">Edit profile</button>}</header>
    {notice && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    <form onSubmit={save} className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
      <div className="flex flex-wrap items-center gap-4 border-b border-border pb-5">{personal.profilePhoto ? <img src={personal.profilePhoto} alt="" className="h-16 w-16 rounded-full object-cover" /> : <div className="grid h-16 w-16 place-items-center rounded-full bg-indigo-600 text-xl font-bold text-white">{fullName.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</div>}<div><h2 className="text-lg font-semibold">{fullName}</h2><p className="text-sm text-muted-foreground">{user.email}</p></div></div>
      {editing ? <div className="grid gap-4 pt-5 sm:grid-cols-2"><label className="text-sm font-medium">First name<input required maxLength={100} value={draft.firstName} onChange={(event) => setDraft({ ...draft, firstName: event.target.value })} className="mt-1.5 h-10 w-full rounded-lg border border-border bg-background px-3" /></label><label className="text-sm font-medium">Last name<input required maxLength={100} value={draft.lastName} onChange={(event) => setDraft({ ...draft, lastName: event.target.value })} className="mt-1.5 h-10 w-full rounded-lg border border-border bg-background px-3" /></label><label className="text-sm font-medium">Phone<input type="tel" maxLength={40} value={draft.phone} onChange={(event) => setDraft({ ...draft, phone: event.target.value })} className="mt-1.5 h-10 w-full rounded-lg border border-border bg-background px-3" /></label><label className="text-sm font-medium">Profile photo URL<input type="url" maxLength={500} value={draft.profilePhoto} onChange={(event) => setDraft({ ...draft, profilePhoto: event.target.value })} className="mt-1.5 h-10 w-full rounded-lg border border-border bg-background px-3" /><span className="mt-1 block text-xs text-muted-foreground">Image uploads are not configured.</span></label><p className="sm:col-span-2 text-xs text-muted-foreground">Email is read-only; changing it requires email verification. Address and emergency contact fields are not in the current user profile data model.</p><div className="sm:col-span-2 flex justify-end gap-2 border-t border-border pt-4"><button type="button" disabled={saving} onClick={() => { setDraft({ firstName: personal.firstName, lastName: personal.lastName, phone: personal.phone ?? '', profilePhoto: personal.profilePhoto ?? '' }); setEditing(false); setError(''); }} className="rounded-lg border border-border px-4 py-2 text-sm">Cancel</button><button type="submit" disabled={saving} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{saving ? 'Saving...' : 'Save changes'}</button></div></div> : <dl className="grid gap-4 pt-5 sm:grid-cols-2"><Detail label="Email" value={user.email} /><Detail label="Phone" value={personal.phone || 'Not provided'} /><Detail label="Account status" value="Active" /><Detail label="Role" value={user.role?.replaceAll('_', ' ') ?? 'Member'} /></dl>}
    </form>
    {employment ? <section className="rounded-2xl border border-border bg-card p-5 shadow-sm"><h2 className="font-semibold">Employment information</h2><dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><Detail label="Employee ID" value={employment.employeeId} /><Detail label="Department" value={employment.department?.name ?? 'Not assigned'} /><Detail label="Designation" value={employment.designation?.name ?? 'Not assigned'} /><Detail label="Reporting manager" value={employment.manager ? `${employment.manager.user.firstName} ${employment.manager.user.lastName} (${employment.manager.employeeId})` : 'Not assigned'} /><Detail label="Joining date" value={new Date(employment.hireDate).toLocaleDateString()} /><Detail label="Employment type" value={employment.employmentType.replaceAll('_', ' ')} /><Detail label="Employment status" value={employment.employmentStatus.replaceAll('_', ' ')} /></dl><p className="mt-4 text-xs text-muted-foreground">These fields are managed through authorized HR workflows.</p></section> : <section className="rounded-2xl border border-dashed border-border bg-card p-5"><h2 className="font-semibold">Employment information</h2><p className="mt-2 text-sm text-muted-foreground">No employee record is linked to this account, so employee ID, department, manager, and employment details are not available.</p></section>}
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm"><h2 className="font-semibold">Organization</h2><dl className="mt-4 grid gap-4 sm:grid-cols-2"><Detail label="Organization" value={user.organization?.name ?? 'Not assigned'} /><Detail label="Organization ID" value={user.organization?.id ?? 'Not available'} /></dl></section>
  </div>;
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-xs font-medium uppercase text-muted-foreground">{label}</dt><dd className="mt-1 break-words text-sm font-medium">{value}</dd></div>;
}
