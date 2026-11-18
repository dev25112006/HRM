'use client';

import { FormEvent, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/http';

type Profile = {
  employeeId: string; hireDate: string; employmentType: string; employmentStatus: string;
  dateOfBirth: string | null; gender: string | null; nationality: string | null;
  department: { name: string } | null; designation: { name: string } | null;
  branch: { name: string; city: string | null } | null;
  manager: { employeeId: string; user: { firstName: string; lastName: string } } | null;
  user: { firstName: string; lastName: string; email: string; phone: string | null; avatarUrl: string | null };
};
type Draft = { firstName: string; lastName: string; phone: string; dateOfBirth: string; gender: string; nationality: string; profilePhoto: string };
const emptyDraft: Draft = { firstName: '', lastName: '', phone: '', dateOfBirth: '', gender: '', nationality: '', profilePhoto: '' };

async function readProfile(response: Response): Promise<Profile> {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof body.message === 'string' ? body.message : `Request failed (${response.status})`);
  return body as Profile;
}
function toDraft(profile: Profile): Draft { return { firstName: profile.user.firstName, lastName: profile.user.lastName, phone: profile.user.phone ?? '', dateOfBirth: profile.dateOfBirth?.slice(0, 10) ?? '', gender: profile.gender ?? '', nationality: profile.nationality ?? '', profilePhoto: profile.user.avatarUrl ?? '' }; }
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block text-sm font-medium">{label}<div className="mt-1.5">{children}</div></label>; }
const inputClass = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60';

export default function EmployeeProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const load = async () => { setLoading(true); setError(''); try { const result = await readProfile(await apiFetch('/employees/me')); setProfile(result); setDraft(toDraft(result)); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load your profile.'); } finally { setLoading(false); } };
  useEffect(() => { void load(); }, []);
  const update = (key: keyof Draft, value: string) => setDraft((current) => ({ ...current, [key]: value }));
  const cancel = () => { if (profile) setDraft(toDraft(profile)); setEditing(false); setError(''); };
  const save = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true); setError(''); setNotice('');
    try {
      const payload = { firstName: draft.firstName.trim(), lastName: draft.lastName.trim(), phone: draft.phone.trim() || null, dateOfBirth: draft.dateOfBirth || null, gender: draft.gender || null, nationality: draft.nationality.trim() || null, profilePhoto: draft.profilePhoto.trim() || null };
      const result = await readProfile(await apiFetch('/employees/me', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }));
      setProfile(result); setDraft(toDraft(result)); setEditing(false); setNotice('Profile changes saved.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save your profile.'); }
    finally { setSaving(false); }
  };

  if (loading) return <div aria-busy="true" className="h-72 animate-pulse rounded-2xl bg-muted" />;
  if (!profile) return <section className="rounded-xl border border-border bg-card p-6"><h1 className="text-2xl font-bold">My Profile</h1><p role="alert" className="mt-3 text-sm text-red-700">{error || 'Profile unavailable.'}</p><button onClick={() => void load()} className="mt-4 rounded-lg border px-3 py-2 text-sm">Try again</button></section>;
  const managerName = profile.manager ? `${profile.manager.user.firstName} ${profile.manager.user.lastName}` : 'Not assigned';
  const employment: Array<[string, string]> = [
    ['Employee ID', profile.employeeId], ['Department', profile.department?.name ?? 'Not assigned'], ['Designation', profile.designation?.name ?? 'Not assigned'],
    ['Reporting manager', managerName], ['Joining date', new Date(profile.hireDate).toLocaleDateString()], ['Employment type', profile.employmentType.replaceAll('_', ' ')], ['Employment status', profile.employmentStatus.replaceAll('_', ' ')],
  ];
  return <section className="mx-auto max-w-5xl space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm text-indigo-600">Employee ID {profile.employeeId}</p><h1 className="text-2xl font-bold">My Profile</h1><p className="mt-1 text-sm text-muted-foreground">Edit your personal details. Employment information is managed by HR.</p></div>{!editing && <button type="button" onClick={() => { setNotice(''); setError(''); setEditing(true); }} className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700">Edit profile</button>}</header>
    {notice && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}{error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    <form onSubmit={(event) => void save(event)} className="space-y-5">
      <article className="rounded-2xl border border-border bg-card p-6 shadow-sm"><div className="flex flex-wrap items-center gap-4 border-b border-border pb-5">{profile.user.avatarUrl ? <img src={profile.user.avatarUrl} alt="Profile" className="h-16 w-16 rounded-full object-cover ring-2 ring-indigo-100" /> : <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-xl font-bold text-white">{profile.user.firstName[0]}{profile.user.lastName[0]}</div>}<div><h2 className="text-lg font-semibold">{profile.user.firstName} {profile.user.lastName}</h2><p className="text-sm text-muted-foreground">{profile.user.email}</p></div></div>
        {editing ? <div className="grid gap-4 pt-5 sm:grid-cols-2"><Field label="First name"><input className={inputClass} maxLength={100} required value={draft.firstName} onChange={(e) => update('firstName', e.target.value)} /></Field><Field label="Last name"><input className={inputClass} maxLength={100} required value={draft.lastName} onChange={(e) => update('lastName', e.target.value)} /></Field><Field label="Phone"><input className={inputClass} type="tel" maxLength={40} value={draft.phone} onChange={(e) => update('phone', e.target.value)} /></Field><Field label="Date of birth"><input className={inputClass} type="date" max={new Date().toISOString().slice(0, 10)} value={draft.dateOfBirth} onChange={(e) => update('dateOfBirth', e.target.value)} /></Field><Field label="Gender"><select className={inputClass} value={draft.gender} onChange={(e) => update('gender', e.target.value)}><option value="">Not specified</option><option value="MALE">Male</option><option value="FEMALE">Female</option><option value="OTHER">Other</option><option value="PREFER_NOT_TO_SAY">Prefer not to say</option></select></Field><Field label="Nationality"><input className={inputClass} maxLength={80} value={draft.nationality} onChange={(e) => update('nationality', e.target.value)} /></Field><div className="sm:col-span-2"><Field label="Profile photo URL"><input className={inputClass} type="url" maxLength={500} placeholder="https://…" value={draft.profilePhoto} onChange={(e) => update('profilePhoto', e.target.value)} /></Field><p className="mt-1 text-xs text-muted-foreground">Use an HTTPS image URL. Upload storage is not configured.</p></div><div className="sm:col-span-2 text-xs text-muted-foreground">Email changes require a verification flow and are not editable here.</div></div> : <dl className="grid gap-4 pt-5 sm:grid-cols-2 lg:grid-cols-3">{[['Phone', profile.user.phone ?? 'Not provided'], ['Date of birth', profile.dateOfBirth ? new Date(profile.dateOfBirth).toLocaleDateString() : 'Not provided'], ['Gender', profile.gender?.replaceAll('_', ' ') ?? 'Not provided'], ['Nationality', profile.nationality ?? 'Not provided']].map(([label, value]) => <div key={label}><dt className="text-xs font-medium uppercase text-muted-foreground">{label}</dt><dd className="mt-1 text-sm font-medium">{value}</dd></div>)}</dl>}
      </article>
      <article className="rounded-2xl border border-border bg-card p-6 shadow-sm"><h2 className="font-semibold">Employment details <span className="ml-2 text-xs font-normal text-muted-foreground">Read only</span></h2><dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{employment.map(([label, value]) => <div key={label}><dt className="text-xs font-medium uppercase text-muted-foreground">{label}</dt><dd className="mt-1 text-sm font-medium">{value}</dd></div>)}<div><dt className="text-xs font-medium uppercase text-muted-foreground">Location</dt><dd className="mt-1 text-sm font-medium">{[profile.branch?.name, profile.branch?.city].filter(Boolean).join(', ') || 'Not assigned'}</dd></div></dl></article>
      {editing && <div className="flex justify-end gap-3"><button type="button" disabled={saving} onClick={cancel} className="rounded-lg border border-border px-4 py-2.5 text-sm">Cancel</button><button type="submit" disabled={saving} className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{saving ? 'Saving…' : 'Save changes'}</button></div>}
    </form>
    <p className="rounded-xl border border-border bg-muted/30 p-4 text-sm text-muted-foreground">Address and emergency contact fields are not stored by the current employee profile schema.</p>
  </section>;
}
