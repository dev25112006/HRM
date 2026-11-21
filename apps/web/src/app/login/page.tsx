'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { fetchMe, login, AuthError, requestPasswordReset } from '@/lib/auth';
import * as P from '@/lib/platform';

type View = 'login' | 'forgot';

export default function LoginPage() {
  const router = useRouter();
  const [view, setView] = useState<View>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const readRedirect = (): string | null => {
    if (typeof window === 'undefined') return null;
    const value = new URLSearchParams(window.location.search).get('redirect');
    return value && value.startsWith('/') && !value.startsWith('//') ? value : null;
  };

  const isWithinRoute = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

  const redirectAfterLogin = async () => {
    const user = await fetchMe();
    if (user.mustChangePassword) {
      router.replace('/change-password');
      return;
    }
    const requested = readRedirect();
    if (!user.organization) {
      await P.fetchPlatformMe();
      router.replace(requested && isWithinRoute(requested, '/platform') ? requested : '/platform');
      return;
    }
    if (user.role === 'employee') {
      router.replace(requested && isWithinRoute(requested, '/employee') ? requested : '/employee/dashboard');
      return;
    }
    if (user.role === 'hr_manager') {
      router.replace(requested && isWithinRoute(requested, '/hr') ? requested : '/hr/dashboard');
      return;
    }
    if (user.role === 'org_admin') {
      router.replace(requested && isWithinRoute(requested, '/dashboard') ? requested : '/dashboard');
      return;
    }
    router.replace('/dashboard');
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!event.currentTarget.reportValidity()) return;
    if (loading) return;
    setLoading(true); setError(''); setNotice('');
    try {
      await login(email.trim(), password, rememberMe);
      await redirectAfterLogin();
    } catch (cause) {
      setError(cause instanceof AuthError ? cause.message : cause instanceof TypeError ? 'Unable to reach the HRM API. Please try again.' : 'Login failed. Please check your credentials and try again.');
    } finally { setLoading(false); }
  };

  const handleResetRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!event.currentTarget.reportValidity()) return;
    if (loading) return;
    setLoading(true); setError(''); setNotice('');
    try {
      await requestPasswordReset(resetEmail.trim());
      setNotice('If an active account exists and email delivery is configured, a secure reset link will be sent shortly.');
    } catch (cause) {
      setError(cause instanceof AuthError ? cause.message : 'Unable to submit the reset request. Please try again.');
    } finally { setLoading(false); }
  };

  const switchView = (next: View) => { setView(next); setError(''); setNotice(''); if (next === 'forgot') setResetEmail(email); };

  return (
    <main className="flex min-h-screen flex-col bg-[#f8f7fc] text-slate-900 lg:grid lg:grid-cols-[1.08fr_.92fr]">
      <section className="relative order-2 isolate flex min-h-0 flex-col overflow-hidden bg-gradient-to-br from-[#17133f] via-[#302077] to-[#6845c7] px-6 py-7 text-white sm:px-10 lg:order-none lg:min-h-screen lg:px-12 xl:px-[7vw]" aria-label="People Pilot platform overview">
        <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
          <div className="login-glow absolute -left-24 top-24 h-72 w-72 rounded-full bg-violet-400/30 blur-[90px]" />
          <div className="login-glow login-glow-delay absolute -right-16 top-1/3 h-80 w-80 rounded-full bg-fuchsia-400/20 blur-[100px]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_15%,rgba(255,255,255,.09),transparent_28%),radial-gradient(circle_at_80%_75%,rgba(170,137,255,.18),transparent_32%)]" />
          <span className="absolute left-[12%] top-[34%] h-2 w-2 rounded-full bg-violet-200/80 shadow-[0_0_22px_8px_rgba(196,181,253,.35)]" />
          <span className="absolute right-[13%] top-[20%] h-1.5 w-1.5 rounded-full bg-fuchsia-200/80 shadow-[0_0_18px_7px_rgba(232,121,249,.35)]" />
        </div>

        <div className="hidden lg:block"><Brand light /></div>
        <div className="mx-auto flex w-full max-w-[780px] flex-1 flex-col justify-center pb-8 pt-12 lg:pt-4">
          <div className="mb-5 inline-flex w-fit items-center gap-2 rounded-full border border-white/20 bg-white/[0.08] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[.14em] text-violet-100 shadow-inner shadow-white/5 backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_10px_2px_rgba(110,231,183,.55)]" />HRM Platform
          </div>
          <h1 className="max-w-[610px] text-4xl font-semibold leading-[1.12] tracking-[-.04em] sm:text-5xl xl:text-[56px]">All-in-One HRM for <span className="bg-gradient-to-r from-violet-200 via-fuchsia-100 to-white bg-clip-text text-transparent">Modern Teams</span></h1>
          <p className="mt-4 max-w-[560px] text-sm leading-6 text-violet-100/80 sm:text-base sm:leading-7">Manage your people, attendance, leaves, payroll and more — in one powerful platform.</p>

          <div className="dashboard-float relative mx-auto mt-9 hidden w-full max-w-[710px] rounded-[22px] border border-white/20 bg-white/[0.12] p-2 shadow-[0_35px_90px_rgba(8,6,35,.38)] backdrop-blur-xl sm:mt-11 sm:block sm:p-3" aria-label="Illustrative HRM dashboard preview">
            <div className="overflow-hidden rounded-[15px] border border-white/70 bg-[#fafaff] text-slate-800 shadow-2xl">
              <div className="flex h-[335px] sm:h-[370px]">
                <aside className="hidden w-[138px] shrink-0 flex-col bg-[#171936] p-3 text-white sm:flex">
                  <div className="mb-6 flex items-center gap-2 px-1"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-violet-400 to-blue-500 text-xs font-bold">M</span><span className="text-[11px] font-bold tracking-wide">People Pilot</span></div>
                  <div className="space-y-1 text-[9px] font-medium text-slate-300">
                    {['Dashboard', 'Employees', 'Attendance', 'Leaves', 'Payroll', 'Reports'].map((item, index) => <div key={item} className={`flex items-center gap-2 rounded-lg px-2 py-2 ${index === 0 ? 'bg-violet-600 text-white shadow-md shadow-violet-950/30' : ''}`}><span className="flex h-4 w-4 items-center justify-center rounded bg-white/10 text-[8px]">{['◫', '♙', '◷', '▣', '＄', '⌁'][index]}</span>{item}</div>)}
                  </div>
                  <div className="mt-auto rounded-lg border border-white/10 bg-white/[.06] p-2"><div className="flex items-center gap-2"><div className="h-5 w-5 rounded-full bg-gradient-to-br from-amber-200 to-rose-300"/><div><div className="text-[8px] font-semibold">Akash Kumar</div><div className="text-[7px] text-slate-400">Workspace admin</div></div></div></div>
                </aside>
                <div className="min-w-0 flex-1 p-3 sm:p-5">
                  <div className="flex items-center justify-between"><div><p className="text-[8px] font-semibold uppercase tracking-[.16em] text-violet-600 sm:text-[9px]">Monday, October 14</p><h2 className="mt-1 text-sm font-bold tracking-tight sm:text-lg">People overview</h2></div><div className="flex h-7 items-center rounded-lg border border-slate-200 bg-white px-2 text-[8px] font-medium text-slate-500 shadow-sm sm:h-8 sm:text-[9px]">This month&nbsp;⌄</div></div>
                  <div className="mt-4 grid grid-cols-3 gap-2 sm:mt-5 sm:gap-3">
                    <MiniStat label="Total employees" value="248" change="↑ 12%" tint="violet" icon="♙" />
                    <MiniStat label="Present today" value="221" change="89.1%" tint="green" icon="✓" />
                    <MiniStat label="On leave" value="12" change="Today" tint="amber" icon="◷" />
                  </div>
                  <div className="mt-3 grid grid-cols-[1.45fr_1fr] gap-2 sm:mt-4 sm:gap-3">
                    <div className="rounded-xl border border-slate-100 bg-white p-2.5 shadow-[0_3px_12px_rgba(30,27,75,.04)] sm:p-3"><div className="flex items-center justify-between"><div><p className="text-[9px] font-semibold sm:text-[10px]">Attendance analytics</p><p className="mt-0.5 text-[7px] text-slate-400 sm:text-[8px]">Daily attendance this week</p></div><span className="rounded-md bg-emerald-50 px-1.5 py-1 text-[7px] font-semibold text-emerald-700">+4.8%</span></div><div className="relative mt-3 h-[96px] sm:mt-4 sm:h-[112px]"><div className="absolute inset-0 flex flex-col justify-between">{[1,2,3,4].map((n) => <span key={n} className="border-t border-dashed border-slate-100" />)}</div><svg viewBox="0 0 320 105" className="absolute inset-0 h-full w-full" role="img" aria-label="Attendance trend chart"><defs><linearGradient id="attendance-area" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#8b5cf6" stopOpacity=".25"/><stop offset="1" stopColor="#8b5cf6" stopOpacity="0"/></linearGradient></defs><path d="M0 82 C25 78 32 49 58 55 S91 75 119 46 S159 51 180 36 S215 59 240 31 S279 43 320 12 V105 H0Z" fill="url(#attendance-area)"/><path d="M0 82 C25 78 32 49 58 55 S91 75 119 46 S159 51 180 36 S215 59 240 31 S279 43 320 12" fill="none" stroke="#7653dc" strokeWidth="3" strokeLinecap="round"/></svg><div className="absolute -bottom-4 flex w-full justify-between text-[7px] text-slate-400"><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span></div></div></div>
                    <div className="rounded-xl border border-slate-100 bg-white p-2.5 shadow-[0_3px_12px_rgba(30,27,75,.04)] sm:p-3"><p className="text-[9px] font-semibold sm:text-[10px]">Team distribution</p><p className="mt-0.5 text-[7px] text-slate-400 sm:text-[8px]">By department</p><div className="mt-2 flex items-center justify-center"><div className="relative flex h-[84px] w-[84px] items-center justify-center rounded-full sm:h-[96px] sm:w-[96px]" style={{ background: 'conic-gradient(#7856df 0 36%, #a78bfa 36% 62%, #c4b5fd 62% 79%, #e9d5ff 79% 91%, #e9edf5 91% 100%)' }}><div className="flex h-[55px] w-[55px] items-center justify-center rounded-full bg-white text-center sm:h-[64px] sm:w-[64px]"><span className="text-[7px] text-slate-400">Team<br/><b className="text-xs text-slate-800">248</b></span></div></div></div><div className="mt-2 grid grid-cols-2 gap-x-1 gap-y-1 text-[7px] text-slate-500"><Legend color="bg-violet-600" label="Engineering"/><Legend color="bg-violet-400" label="Product"/><Legend color="bg-violet-300" label="Sales"/><Legend color="bg-purple-200" label="People"/></div></div>
                  </div>
                  <div className="mt-3 flex items-center justify-between rounded-lg border border-slate-100 bg-white px-2.5 py-2 text-[8px] shadow-[0_3px_12px_rgba(30,27,75,.04)] sm:mt-4 sm:px-3"><span className="font-semibold">Today at a glance</span><span className="text-slate-400">221 present <i className="mx-1 not-italic">·</i> 12 on leave <i className="mx-1 not-italic">·</i> <b className="text-emerald-600">15 remote</b></span></div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="mx-auto grid w-full max-w-[780px] grid-cols-2 gap-x-3 gap-y-4 border-t border-white/15 pt-5 sm:grid-cols-4 lg:mt-0 lg:pb-2">
          <Feature icon="⚡" title="Faster HR" subtitle="Operations"/><Feature icon="◈" title="Secure &" subtitle="Reliable"/><Feature icon="⌁" title="People" subtitle="Analytics"/><Feature icon="↗" title="Scalable for" subtitle="Growth"/>
        </div>
      </section>

      <section className="relative order-1 flex min-h-screen items-center justify-center overflow-hidden px-5 py-12 sm:px-10 lg:order-none lg:px-12 xl:px-[7vw]" aria-label={view === 'login' ? 'Sign in to People Pilot' : 'Request a password reset'}>
        <div className="pointer-events-none absolute -right-36 -top-36 h-[470px] w-[470px] rounded-full bg-violet-100/70 blur-3xl" aria-hidden="true" />
        <div key={view} className="login-enter relative w-full max-w-[430px]">
          <div className="mb-11 flex justify-center lg:hidden"><Brand /></div>
          <div className="mb-9 hidden lg:block"><Brand /></div>
          <div className="mb-8">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[.18em] text-violet-600">Your people, in sync</p>
            <h2 className="text-[34px] font-semibold tracking-[-.045em] text-[#171536] sm:text-[40px]">{view === 'login' ? 'Welcome Back' : 'Reset your password'}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">{view === 'login' ? 'Login to your HRM account' : 'Enter your registered email and we’ll send a secure reset link.'}</p>
          </div>

          {view === 'login' ? <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {error && <Alert kind="error" message={error}/>}
            {notice && <Alert kind="success" message={notice}/>}
            <div><label htmlFor="email" className="mb-2 block text-[13px] font-semibold text-slate-700">Email Address</label><div className="login-input flex h-[54px] items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 shadow-[0_2px_8px_rgba(31,27,75,.025)] transition"><Icon name="mail"/><input id="email" name="email" type="email" placeholder="Enter your email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="username" autoCapitalize="none" spellCheck={false} className="h-full min-w-0 flex-1 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400" /></div></div>
            <div><label htmlFor="password" className="mb-2 block text-[13px] font-semibold text-slate-700">Password</label><div className="login-input flex h-[54px] items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 shadow-[0_2px_8px_rgba(31,27,75,.025)] transition"><Icon name="lock"/><input id="password" name="password" type={showPassword ? 'text' : 'password'} placeholder="Enter your password" value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete="current-password" className="h-full min-w-0 flex-1 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400"/><button type="button" onClick={() => setShowPassword((current) => !current)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} className="rounded-md p-1 text-slate-400 transition hover:text-violet-700 focus-visible:text-violet-700"><Icon name={showPassword ? 'eyeOff' : 'eye'}/></button></div></div>
            <div className="flex items-center justify-between gap-3 pt-0.5 text-[13px]"><label className="flex cursor-pointer items-center gap-2.5 font-medium text-slate-600"><input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} className="h-4 w-4 rounded border-slate-300 accent-violet-600"/>Remember me</label><button type="button" onClick={() => switchView('forgot')} className="font-semibold text-violet-700 transition hover:text-violet-900">Forgot password?</button></div>
            <button type="submit" disabled={loading} onClick={(event) => { const form = event.currentTarget.form; if (form && !form.checkValidity()) form.reportValidity(); }} className="login-button group mt-1 flex h-[54px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#6742d1] via-[#7045d5] to-[#8a4fe0] text-sm font-semibold text-white shadow-[0_12px_24px_rgba(104,66,209,.22)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_30px_rgba(104,66,209,.3)] active:translate-y-0 disabled:cursor-wait disabled:opacity-70">{loading ? <><Spinner/>Signing in…</> : <>Login <Icon name="arrow" className="transition-transform group-hover:translate-x-1"/></>}</button>
          </form> : <form onSubmit={handleResetRequest} className="space-y-5" noValidate>
            {error && <Alert kind="error" message={error}/>}{notice && <Alert kind="success" message={notice}/>}
            <div><label htmlFor="reset-email" className="mb-2 block text-[13px] font-semibold text-slate-700">Email Address</label><div className="login-input flex h-[54px] items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 shadow-[0_2px_8px_rgba(31,27,75,.025)] transition"><Icon name="mail"/><input id="reset-email" name="email" type="email" placeholder="Enter your email" value={resetEmail} onChange={(event) => setResetEmail(event.target.value)} required autoComplete="email" autoCapitalize="none" spellCheck={false} className="h-full min-w-0 flex-1 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400"/></div></div>
            <button type="submit" disabled={loading} onClick={(event) => { const form = event.currentTarget.form; if (form && !form.checkValidity()) form.reportValidity(); }} className="login-button flex h-[54px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#6742d1] to-[#8a4fe0] text-sm font-semibold text-white shadow-[0_12px_24px_rgba(104,66,209,.22)] transition hover:-translate-y-0.5 hover:shadow-[0_16px_30px_rgba(104,66,209,.3)] disabled:cursor-wait disabled:opacity-70">{loading ? <><Spinner/>Sending…</> : <>Send reset link <Icon name="arrow"/></>}</button>
            <button type="button" onClick={() => switchView('login')} className="mx-auto flex items-center gap-2 py-2 text-sm font-semibold text-slate-500 transition hover:text-violet-700"><Icon name="back"/>Back to login</button>
          </form>}
          <div className="mt-8 flex items-center justify-center gap-2 text-[11px] font-medium text-slate-400"><Icon name="shield"/>Secure access to your HR workspace</div>
        </div>
      </section>
      <style jsx global>{`
        .login-enter { animation: login-enter 550ms cubic-bezier(.2,.8,.2,1) both; }
        .dashboard-float { animation: dashboard-float 7s ease-in-out infinite; }
        .login-glow { animation: login-glow 11s ease-in-out infinite alternate; }
        .login-glow-delay { animation-delay: -4s; }
        .login-input:focus-within { border-color: #8b5cf6; box-shadow: 0 0 0 4px rgba(139,92,246,.12), 0 4px 14px rgba(61,38,128,.06); }
        .login-button { background-size: 160% 100%; background-position: 0% 50%; }
        .login-button:hover { background-position: 100% 50%; }
        @keyframes login-enter { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes dashboard-float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-7px); } }
        @keyframes login-glow { from { transform: translate3d(-8px,0,0) scale(.96); opacity:.65; } to { transform: translate3d(14px,12px,0) scale(1.08); opacity:1; } }
        @media (prefers-reduced-motion: reduce) { .login-enter,.dashboard-float,.login-glow { animation: none !important; } }
      `}</style>
    </main>
  );
}

function Brand({ light = false }: { light?: boolean }) {
  return <div className="flex items-center gap-3"><div className="relative flex h-11 w-11 items-center justify-center rounded-[14px] bg-gradient-to-br from-[#b69aff] via-[#8d6cf0] to-[#5e77ed] shadow-lg shadow-violet-950/20"><span className="text-lg font-extrabold tracking-tight text-white">M</span><span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-[#403080] bg-cyan-300"/></div><div><p className={`text-[17px] font-bold tracking-[-.03em] ${light ? 'text-white' : 'text-[#1d1941]'}`}>People Pilot</p><p className={`mt-0.5 text-[10px] font-medium tracking-wide ${light ? 'text-violet-100/65' : 'text-slate-400'}`}>Human Resource Management</p></div></div>;
}

function Feature({ icon, title, subtitle }: { icon: string; title: string; subtitle: string }) { return <div className="group flex items-center gap-2.5 rounded-xl transition duration-200 hover:-translate-y-0.5"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[.1] text-sm text-violet-100 shadow-inner shadow-white/10 transition group-hover:border-white/30 group-hover:bg-white/[.16]">{icon}</span><span className="text-[10px] leading-[1.45] text-violet-100/70"><b className="block text-[11px] font-semibold text-white">{title}</b>{subtitle}</span></div>; }
function MiniStat({ label, value, change, tint, icon }: { label: string; value: string; change: string; tint: 'violet' | 'green' | 'amber'; icon: string }) { const colors = { violet: 'bg-violet-50 text-violet-700', green: 'bg-emerald-50 text-emerald-700', amber: 'bg-amber-50 text-amber-700' }; return <div className="rounded-xl border border-slate-100 bg-white p-2 shadow-[0_3px_12px_rgba(30,27,75,.04)] sm:p-3"><div className="flex items-start justify-between"><span className={`flex h-6 w-6 items-center justify-center rounded-lg text-[10px] font-bold sm:h-7 sm:w-7 sm:text-xs ${colors[tint]}`}>{icon}</span><span className="rounded bg-slate-50 px-1 py-0.5 text-[6px] font-semibold text-emerald-600 sm:text-[7px]">{change}</span></div><p className="mt-2 text-sm font-bold tracking-tight sm:mt-3 sm:text-lg">{value}</p><p className="truncate text-[7px] text-slate-400 sm:text-[8px]">{label}</p></div>; }
function Legend({ color, label }: { color: string; label: string }) { return <span className="flex items-center gap-1"><i className={`h-1.5 w-1.5 rounded-full ${color}`}/>{label}</span>; }
function Alert({ kind, message }: { kind: 'error' | 'success'; message: string }) { return <div role={kind === 'error' ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-sm ${kind === 'error' ? 'border-red-200 bg-red-50 text-red-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}>{message}</div>; }
function Spinner() { return <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"/>; }
function Icon({ name, className = '' }: { name: 'mail' | 'lock' | 'eye' | 'eyeOff' | 'arrow' | 'back' | 'shield'; className?: string }) { const shared = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }; const paths: Record<typeof name, React.ReactNode> = { mail: <><rect x="3" y="5" width="18" height="14" rx="3" {...shared}/><path d="m4 7 8 6 8-6" {...shared}/></>, lock: <><rect x="4" y="10" width="16" height="11" rx="3" {...shared}/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2" {...shared}/></>, eye: <><path d="M2.5 12s3.2-6 9.5-6 9.5 6 9.5 6-3.2 6-9.5 6-9.5-6-9.5-6Z" {...shared}/><circle cx="12" cy="12" r="2.5" {...shared}/></>, eyeOff: <><path d="m3 3 18 18M10.6 6.2A10.6 10.6 0 0 1 12 6c6.3 0 9.5 6 9.5 6a15 15 0 0 1-3.1 3.7M6.2 6.3C3.8 7.9 2.5 12 2.5 12s3.2 6 9.5 6a9.9 9.9 0 0 0 3.1-.5" {...shared}/></>, arrow: <path d="M5 12h14m-6-6 6 6-6 6" {...shared}/>, back: <path d="m14 18-6-6 6-6M8 12h12" {...shared}/>, shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" {...shared}/><path d="m9 12 2 2 4-4" {...shared}/></> }; return <svg aria-hidden="true" viewBox="0 0 24 24" className={`h-[18px] w-[18px] shrink-0 ${name === 'mail' || name === 'lock' ? 'text-violet-500' : 'text-current'} ${className}`} {...shared}>{paths[name]}</svg>; }
