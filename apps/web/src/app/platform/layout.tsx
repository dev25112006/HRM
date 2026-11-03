'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { fetchMe, logout as apiLogout } from '@/lib/auth';
import * as P from '@/lib/platform';

const navItems = [
  { href: '/platform', label: 'Dashboard' },
  { href: '/platform/users', label: 'Platform Users' },
  { href: '/platform/organizations', label: 'Organizations' },
  { href: '/platform/invitations', label: 'Invitations' },
  { href: '/platform/admin-invitations', label: 'Admin Invitations' },
  { href: '/platform/demo-requests', label: 'Demo Requests' },
  { href: '/platform/subscriptions', label: 'Subscriptions' },
  { href: '/platform/plans', label: 'Plans' },
  { href: '/platform/audit-logs', label: 'Audit Logs' },
];

function IconMenu(props: React.SVGProps<SVGSVGElement>) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}><path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" /></svg>;
}

export default function PlatformLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [user, setUser] = useState<P.PlatformUser | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await fetchMe();
        const me = await P.fetchPlatformMe();
        if (cancelled) return;
        setUser(me);
        setAllowed(true);
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : '';
        if (msg.toLowerCase().includes('unauth') || msg.toLowerCase().includes('invalid token')) {
          router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
        } else {
          setAllowed(false);
        }
      }
    })();
    return () => { cancelled = true; };
  }, [pathname, router]);

  const handleLogout = async () => {
    try { await apiLogout(); } catch {}
    router.replace('/login');
  };

  if (allowed === null) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-100 text-sm text-slate-500">Checking platform access...</div>;
  }
  if (!allowed) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-100 text-sm text-red-700">You do not have access to the platform administration area.</div>;
  }

  const activeLabel = navItems.find((item) => item.href === pathname)?.label ?? 'Platform';

  const sidebar = (
    <div className="flex h-full flex-col bg-navy-900 text-slate-200">
      <div className="flex h-16 items-center px-5">
        <div>
          <p className="text-sm font-semibold text-white">MYR HRM</p>
          <p className="text-xs text-slate-400">Platform Administration</p>
        </div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {navItems.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`block rounded-lg px-3 py-2 text-sm font-medium transition-colors ${active ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-white/10 hover:text-white'}`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-white/10 p-4">
        <p className="truncate text-sm font-medium text-white">{user?.firstName} {user?.lastName}</p>
        <p className="truncate text-xs text-slate-400">{user?.email}</p>
        <button onClick={handleLogout} className="mt-3 w-full rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10">Sign out</button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-100">
      <div className="flex min-h-screen">
        <aside className="hidden w-64 shrink-0 lg:block">{sidebar}</aside>
        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <button className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} aria-label="Close navigation" />
            <aside className="relative h-full w-72">{sidebar}</aside>
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
            <div className="flex h-16 items-center justify-between px-4 sm:px-6">
              <div className="flex items-center gap-3">
                <button className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
                  <IconMenu className="h-5 w-5" />
                </button>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Platform</p>
                  <h1 className="text-lg font-semibold text-slate-900">{activeLabel}</h1>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm font-medium text-slate-900">{user?.firstName} {user?.lastName}</p>
                <p className="text-xs text-slate-500">Super Admin</p>
              </div>
            </div>
          </header>
          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto w-full max-w-7xl">{children}</div>
          </main>
        </div>
      </div>
    </div>
  );
}
