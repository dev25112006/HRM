
'use client';

import {
  useState,
  useEffect,
  useCallback,
} from 'react';

import type { ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';

import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { Breadcrumbs } from './Breadcrumbs';
import { CommandPalette } from './CommandPalette';

import {
  fetchMe,
  logout as apiLogout,
  AuthError,
} from '@/lib/auth';

import type { AuthUser } from '@/lib/auth';
import { DashboardSubscriptionBar } from '@/components/dashboard/DashboardSubscriptionBar';
import { apiFetch } from '@/lib/http';
import { EnterpriseEmployeeChatbot } from '@/components/employee/EnterpriseEmployeeChatbot';

export type { AuthUser };

/**
 * Public routes must not display the authenticated HRM shell.
 */
function isPublicRoute(pathname: string): boolean {
  const publicRoutes = [
    '/',
    '/login',
    '/register',
    '/verify-email',
    '/forgot-password',
    '/reset-password',
    '/activate',
    '/change-password',
    '/accept-platform-invitation',
    '/pricing',
    '/features',
    '/solutions',
    '/contact',
    '/book-demo',
    '/terms',
    '/privacy',
    '/careers',
  ];

  if (publicRoutes.includes(pathname)) {
    return true;
  }

  const publicPrefixes = [
    '/accept-invitation',
    '/jobs',
  ];

  return publicPrefixes.some(
    (route) =>
      pathname === route ||
      pathname.startsWith(`${route}/`),
  );
}

export function AppShell({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname() ?? '/';
  const router = useRouter();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const isPlatformRoute = pathname.startsWith('/platform');
  const isPublic = isPublicRoute(pathname);
  const requiredPermissions = (() => {
    if (pathname === '/employees' || pathname.startsWith('/employees/')) {
      if (pathname === '/employees/new') return ['employees.create'];
      if (/^\/employees\/[^/]+\/edit$/.test(pathname)) return ['employees.update'];
      return ['employees.view'];
    }
    if (pathname === '/recruitment' || pathname.startsWith('/recruitment/')) return ['recruitment.view.dashboard'];
    if (pathname === '/vendors' || pathname.startsWith('/vendors/')) return ['vendors.view'];
    if (pathname.startsWith('/training')) return ['training.self', 'training.manage'];
    if (pathname.startsWith('/helpdesk')) return ['helpdesk.self', 'helpdesk.manage'];
    if (pathname.startsWith('/assets')) return ['assets.self', 'assets.manage'];
    if (pathname.startsWith('/ai/chat')) return ['ai.chat'];
    return null;
  })();
  const requiredModule = pathname.startsWith('/vendors') ? 'vendors'
    : pathname.startsWith('/documents') ? 'documents'
      : pathname.startsWith('/ai/chat') || pathname.startsWith('/ai-assistant') ? 'ai-reporting'
        : pathname.startsWith('/training') ? 'training-development'
          : pathname.startsWith('/helpdesk') ? 'employee-helpdesk'
            : pathname.startsWith('/assets') ? 'asset-management'
              : pathname === '/reports' ? 'reports'
                : null;
  const accountAccessDenied = pathname.startsWith('/settings/account-access') && user?.role !== 'org_admin' && user?.role !== 'hr_manager';
  const planDenied = Boolean(user && requiredModule && user.planModules != null && !user.planModules.includes(requiredModule));
  const reportsDenied = pathname === '/reports' && user && user.role !== 'employee' && user.role !== 'org_admin'
    && !(user.role === 'platform_admin' ? user.permissions.includes('platform.tenants.view') : user.permissions.includes('reports.view'));
  const routeDenied = Boolean(user && (accountAccessDenied || reportsDenied || (requiredPermissions && !requiredPermissions.some((permission) => user.permissions.includes(permission))) || (requiredModule && user.planModules != null && !user.planModules.includes(requiredModule))));

  // Restore sidebar preference.
  useEffect(() => {
    try {
      const collapsed = window.localStorage.getItem(
        'hrm.sidebar.collapsed',
      );

      if (collapsed === 'true') {
        setSidebarCollapsed(true);
      }
    } catch {
      // Ignore storage access errors.
    }
  }, []);

  // Save sidebar preference.
  useEffect(() => {
    try {
      window.localStorage.setItem(
        'hrm.sidebar.collapsed',
        String(sidebarCollapsed),
      );
    } catch {
      // Ignore storage access errors.
    }
  }, [sidebarCollapsed]);

  // Logout.
  const handleLogout = useCallback(() => {
    void (async () => {
      try {
        await apiLogout();
      } catch {
        // Clear local state even if the API request fails.
      }

      setUser(null);
      router.replace('/login');
    })();
  }, [router]);

  // Authentication and protected-route handling.
  useEffect(() => {
    let cancelled = false;

    const loadUser = async () => {
      // Public pages, including login, never authenticate from an existing cookie.
      if (isPublic || isPlatformRoute) {
        setUser(null);
        setAuthLoading(false);
        return;
      }

      setAuthLoading(true);

      try {
        const me = await fetchMe();

        if (cancelled) return;

        setUser(me);

      } catch (error) {
        if (cancelled) return;

        if (
          error instanceof AuthError ||
          error instanceof Error
        ) {
          setUser(null);
        }

        if (!isPublic && !isPlatformRoute) {
          router.replace(
            `/login?redirect=${encodeURIComponent(pathname)}`,
          );
        }
      } finally {
        if (!cancelled) {
          setAuthLoading(false);
        }
      }
    };

    void loadUser();

    return () => {
      cancelled = true;
    };
  }, [
    pathname,
    router,
    isPublic,
    isPlatformRoute,
  ]);

  // The API guard is authoritative; this redirect keeps restricted tenants in the accessible billing flow.
  useEffect(() => {
    if (!user || !['org_admin', 'hr_manager'].includes(user.role ?? '') || pathname.startsWith('/subscription')) return;
    let cancelled = false;
    void (async () => {
      try {
        const response = await apiFetch('/subscriptions/current', { cache: 'no-store' });
        if (!response.ok) return;
        const body = await response.json();
        if (!cancelled && body?.subscription?.accessRestricted) router.replace('/subscription?required=1');
      } catch { /* Subscription API failures remain visible through the normal guarded API behavior. */ }
    })();
    return () => { cancelled = true; };
  }, [user, pathname, router]);

  // Public and platform routes use their own page layouts.
  if (isPublic || isPlatformRoute) {
    return <>{children}</>;
  }

  // Authenticated HRM application layout.
  return (
    <div className="flex min-h-screen overflow-x-hidden bg-background text-foreground">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() =>
          setSidebarCollapsed((value) => !value)
        }
        user={user}
        onLogout={handleLogout}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          onMenuClick={() =>
            setSidebarOpen((value) => !value)
          }
          user={user}
          onLogout={handleLogout}
        />

        <div className="min-w-0 border-b border-border bg-background/80 px-4 py-2 backdrop-blur md:px-6">
          <div className="w-full min-w-0">
            <Breadcrumbs />
          </div>
        </div>

        {(user?.role === 'org_admin' || user?.role === 'hr_manager') && <DashboardSubscriptionBar />}

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-5 lg:px-6">
          {authLoading && !user ? (
            <div className="w-full min-w-0 text-sm text-muted-foreground">
              Checking session...
            </div>
          ) : (
            <div className="w-full min-w-0">
              {routeDenied ? (
                <section className="rounded-xl border border-border bg-card p-6" role="alert">
                  <h1 className="text-xl font-semibold">{planDenied ? 'Enterprise feature' : 'Access denied'}</h1>
                  <p className="mt-2 text-sm text-muted-foreground">{planDenied ? 'This feature is not included in your current plan. Upgrade to Enterprise to unlock it.' : 'Your organization role does not have permission to open this module.'}</p>
                  {planDenied && user && (user.role === 'org_admin' || user.permissions.includes('subscriptions.billing.manage')) && <button type="button" onClick={() => router.push('/subscription')} className="mt-4 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white">Upgrade plan</button>}
                </section>
              ) : children}
            </div>
          )}
        </main>
      </div>

      <CommandPalette />
      {user && ['employee', 'hr_manager', 'org_admin'].includes(user.role ?? '') && user.planModules?.includes('ai-reporting') && <EnterpriseEmployeeChatbot />}
    </div>
  );
}
