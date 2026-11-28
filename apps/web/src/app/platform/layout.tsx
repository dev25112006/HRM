'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  BarChart, Building2, ChevronLeft, ChevronRight, CreditCard, FileText,
  LayoutDashboard, Mail, Package, Settings, ShieldCheck, ShoppingCart, Users, UserPlus,
} from 'lucide-react';
import { fetchMe, logout as apiLogout } from '@/lib/auth';
import * as P from '@/lib/platform';

const navItems = [
  { href: '/platform', label: 'Dashboard', Icon: LayoutDashboard },
  { href: '/platform/organizations', label: 'Organizations', Icon: Building2 },
  { href: '/platform/provisioning', label: 'Customer Provisioning', Icon: UserPlus },
  { href: '/platform/users', label: 'Platform Users', Icon: Users },
  { href: '/platform/invitations', label: 'Member Invitations', Icon: Mail },
  { href: '/platform/admin-invitations', label: 'Admin Invitations', Icon: ShieldCheck },
  { href: '/platform/subscriptions', label: 'Subscriptions', Icon: CreditCard },
  { href: '/platform/plans', label: 'Plans', Icon: Package },
  { href: '/platform/catalogue', label: 'Product Catalogue', Icon: ShoppingCart },
  { href: '/platform/orders', label: 'Orders & Payments', Icon: CreditCard },
  { href: '/documents', label: 'Documents', Icon: FileText },
  { href: '/reports', label: 'Reports', Icon: BarChart },
  { href: '/platform/settings', label: 'Platform Settings', Icon: Settings },
  { href: '/platform/audit-logs', label: 'Audit Logs', Icon: FileText },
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
  const [collapsed, setCollapsed] = useState(false);
  const [sidebarPreferenceLoaded, setSidebarPreferenceLoaded] = useState(false);

  useEffect(() => {
    try { setCollapsed(window.localStorage.getItem('myr-platform-sidebar-collapsed') === 'true'); }
    finally { setSidebarPreferenceLoaded(true); }
  }, []);

  useEffect(() => {
    if (sidebarPreferenceLoaded) window.localStorage.setItem('myr-platform-sidebar-collapsed', String(collapsed));
  }, [collapsed, sidebarPreferenceLoaded]);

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
          router.replace(`/login?redirect=${encodeURIComponent(pathname ?? '')}`);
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
    return <div className="flex min-h-screen items-center justify-center bg-slate-100 text-sm text-muted-foreground">Checking platform access...</div>;
  }
  if (!allowed) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-100 text-sm text-red-700">You do not have access to the platform administration area.</div>;
  }

  const activeLabel = navItems.find((item) => item.href === pathname || (item.href !== '/platform' && pathname?.startsWith(`${item.href}/`)))?.label ?? 'Platform';

  const sidebar = (
      <div className="flex h-full flex-col bg-navy-900 text-slate-200">
      <div className={`flex h-16 items-center ${collapsed ? 'justify-center px-2 lg:px-0' : 'justify-between px-5'}`}>
        <div className={collapsed ? 'lg:hidden' : ''}>
          <p className="text-sm font-semibold text-white">People Pilot</p>
          <p className="text-xs text-slate-400">Platform Administration</p>
        </div>
        <span className={`hidden h-9 w-9 items-center justify-center rounded-lg bg-blue-600 font-bold text-white ${collapsed ? 'lg:flex' : ''}`} aria-hidden="true">M</span>
        <button type="button" onClick={() => setCollapsed((value) => !value)} className="hidden rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white lg:block" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>
      <nav className={`flex-1 space-y-1 overflow-y-auto py-4 ${collapsed ? 'px-2 lg:px-2' : 'px-3'}`}>
        {navItems.map((item) => {
          const active = item.href === '/platform' ? pathname === item.href : pathname === item.href || Boolean(pathname?.startsWith(`${item.href}/`));
          const Icon = item.Icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              title={collapsed ? item.label : undefined}
              aria-label={collapsed ? item.label : undefined}
              aria-current={active ? 'page' : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-200 ${collapsed ? 'lg:justify-center lg:px-2' : ''} ${active ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:bg-white/10 hover:text-white'}`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className={collapsed ? 'lg:sr-only' : ''}>{item.label}</span>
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
    <div className="min-h-screen bg-background text-foreground">
      <div className="flex min-h-screen">
        <aside className={`hidden shrink-0 transition-[width] duration-200 lg:block ${collapsed ? 'w-20' : 'w-64'}`}>{sidebar}</aside>
        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <button className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} aria-label="Close navigation" />
            <aside className="relative h-full w-72">{sidebar}</aside>
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-border bg-card">
            <div className="flex h-16 items-center justify-between px-4 sm:px-6">
              <div className="flex items-center gap-3">
                <button className="rounded-lg p-2 text-muted-foreground hover:bg-muted lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
                  <IconMenu className="h-5 w-5" />
                </button>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Platform</p>
                  <h1 className="text-lg font-semibold text-foreground">{activeLabel}</h1>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm font-medium text-foreground">{user?.firstName} {user?.lastName}</p>
                <p className="text-xs text-muted-foreground">Super Admin</p>
              </div>
            </div>
          </header>
          <main className="min-w-0 flex-1 px-4 py-6 sm:px-5 lg:px-6">
            <div className="w-full min-w-0">{children}</div>
          </main>
        </div>
      </div>
    </div>
  );
}
