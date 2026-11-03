'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AuthUser } from '@/lib/auth';
import {
  IconDashboard,
  IconEmployees,
  IconAttendance,
  IconLeave,
  IconPayroll,
  IconRecruitment,
  IconReports,
  IconSettings,
  IconLogOut,
} from '@/components/ui/icons';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  disabled?: boolean;
}

const mainNav: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: IconDashboard },
  { href: '/employees', label: 'Employees', icon: IconEmployees },
  { href: '/attendance', label: 'Attendance', icon: IconAttendance },
  { href: '/leave', label: 'Leave', icon: IconLeave },
  { href: '/payroll', label: 'Payroll', icon: IconPayroll },
  { href: '/recruitment', label: 'Recruitment', icon: IconRecruitment },
  { href: '/reports', label: 'Reports', icon: IconReports },
];

const settingsNav: NavItem[] = [
  { href: '/settings', label: 'Settings', icon: IconSettings },
];

export function Sidebar({
  open,
  onClose,
  collapsed = false,
  onToggleCollapse,
  user,
  onLogout,
}: {
  open: boolean;
  onClose: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  user?: AuthUser | null;
  onLogout?: () => void;
}) {
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname.startsWith(href);
  };

  return (
    <>
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col bg-sidebar text-sidebar-foreground shadow-xl transition-all duration-200 md:static md:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'} ${collapsed ? 'w-64 md:w-16' : 'w-64'}`}>
        <div className="flex h-16 items-center gap-3 border-b border-white/10 px-5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white shadow-sm">
            H
          </span>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-tight text-white">HRM Software</p>
              <p className="truncate text-xs text-slate-400">{user?.organization?.name ?? 'Acme Corp.'}</p>
            </div>
          )}
          {onToggleCollapse && (
            <button
              type="button"
              className="ml-auto rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-brand-400"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              onClick={onToggleCollapse}
            >
              <svg role="img" aria-hidden="true" focusable="false" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                {collapsed ? (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 5l7 7-7 7" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M11 19l-7-7 7-7" />
                )}
              </svg>
            </button>
          )}
          <button
            type="button"
            className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-brand-400 md:hidden"
            aria-label="Close navigation"
            onClick={onClose}
          >
            <svg role="img" aria-hidden="true" focusable="false" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <nav className="flex flex-1 flex-col overflow-y-auto px-3 py-4">
          <ul className="space-y-1">
            {mainNav.map((item) => {
              const active = isActive(item.href);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-brand-400 ${
                      active
                        ? 'bg-brand-500/15 text-white'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                    }`}
                    aria-current={active ? 'page' : undefined}
                    onClick={onClose}
                  >
                    <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                    {active && (
                      <span className="ml-auto h-1.5 w-1.5 rounded-full bg-brand-400" aria-hidden="true" />
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="mt-6 border-t border-white/10 pt-4">
            <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Company
            </p>
            <ul className="space-y-1">
              {settingsNav.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-brand-400 ${
                        active
                          ? 'bg-brand-500/15 text-white'
                          : 'text-slate-300 hover:bg-white/5 hover:text-white'
                      }`}
                      aria-current={active ? 'page' : undefined}
                      onClick={onClose}
                    >
                      <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="mt-auto border-t border-white/10 pt-4">
            <div className="flex items-center gap-3 rounded-lg px-3 py-2">
              {(() => {
                const displayName = user
                  ? user.firstName
                    ? `${user.firstName} ${user.lastName}`.trim()
                    : user.email.split('@')[0]
                  : null;
                const initials = displayName
                  ? displayName.split(' ').map((p) => p.charAt(0)).join('').slice(0, 2).toUpperCase()
                  : '?';
                return (
                  <>
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-700 text-sm font-semibold text-white">
                      {initials}
                    </span>
                    {!collapsed && (
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-white">{displayName ?? 'Not signed in'}</p>
                        <p className="truncate text-xs text-slate-400">{user?.role ?? 'Guest'}</p>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onLogout?.();
              }}
              className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-white/5 hover:text-white focus-visible:ring-2 focus-visible:ring-brand-400"
            >
              <IconLogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
              {!collapsed && <span>Sign out</span>}
            </button>
          </div>
        </nav>
      </aside>

      {open && (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          aria-label="Close navigation"
          onClick={onClose}
        />
      )}
    </>
  );
}
