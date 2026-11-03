'use client';

import { useState, useEffect, useCallback } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { Breadcrumbs } from './Breadcrumbs';
import { CommandPalette } from './CommandPalette';
import { fetchMe, logout as apiLogout, AuthUser, AuthError } from '@/lib/auth';

export type { AuthUser };

const DEFAULT_DESTINATION = '/employees';

/** Returns a safe same-origin absolute path, or null if unsafe. */
function safeRedirect(value: string | null | undefined): string | null {
  if (!value) return null;
  if (!value.startsWith('/') || value.startsWith('//')) return null;
  try {
    new URL(value, 'http://example.com');
    return value;
  } catch {
    return null;
  }
}

/** Reads the `redirect` path from the client URL search params. */
function readRedirect(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return safeRedirect(new URLSearchParams(window.location.search).get('redirect'));
  } catch {
    return null;
  }
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    try {
      if (window.localStorage.getItem('hrm.sidebar.collapsed') === 'true') {
        setSidebarCollapsed(true);
      }
    } catch {
      // ignore storage access errors
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem('hrm.sidebar.collapsed', String(sidebarCollapsed));
    } catch {
      // ignore storage access errors
    }
  }, [sidebarCollapsed]);

  const handleLogout = useCallback(() => {
    void (async () => {
      try {
        await apiLogout();
      } catch {
        // Clear local state even if the network request fails.
      }
      setUser(null);
      router.replace('/login');
    })();
  }, [router]);

  useEffect(() => {
    let cancelled = false;
    const isLoginRoute = pathname === '/login';
    // Read the requested destination from the URL client-side (avoiding the
    // Next.js useSearchParams Suspense requirement on shared layouts).
    const requestedDestination = readRedirect();

    const loadUser = async () => {
      setAuthLoading(true);
      try {
        const me = await fetchMe();
        if (cancelled) return;
        setUser(me);
        if (isLoginRoute) {
          // Authenticated user landing on /login ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ send to requested or default destination.
          router.replace(requestedDestination ?? DEFAULT_DESTINATION);
        }
      } catch (err) {
        if (cancelled) return;
        // Expired / invalid / unauthenticated session ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ clear identity.
        if (err instanceof AuthError || err instanceof Error) {
          setUser(null);
        }
        if (!isLoginRoute && pathname !== '/') {
          router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
        }
      } finally {
        if (!cancelled) setAuthLoading(false);
      }
    };

    void loadUser();
    return () => {
      cancelled = true;
    };
  }, [pathname, router]);

  const isPlatformRoute = pathname?.startsWith('/platform') ?? false;
  const isPublicLandingRoute = pathname === '/';
  const isPublicInvitationRoute = pathname === '/accept-platform-invitation';

  if (isPlatformRoute || isPublicLandingRoute || isPublicInvitationRoute) {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-screen bg-background text-foreground overflow-x-hidden">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        user={user}
        onLogout={handleLogout}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          onMenuClick={() => setSidebarOpen((v) => !v)}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={() => setSidebarCollapsed((v) => !v)}
          user={user}
          onLogout={handleLogout}
        />
        <div className="border-b border-border bg-background/80 px-4 py-2 backdrop-blur md:px-6">
          <div className="mx-auto w-full max-w-7xl">
            <Breadcrumbs />
          </div>
        </div>
        <main className="flex-1 px-4 py-6 md:px-6 lg:px-8">
          {authLoading && !user ? (
            <div className="mx-auto w-full max-w-7xl text-sm text-muted-foreground">Checking session…</div>
          ) : (
            <div className="mx-auto w-full max-w-7xl">{children}</div>
          )}
        </main>
      </div>
      <CommandPalette />
    </div>
  );
}

