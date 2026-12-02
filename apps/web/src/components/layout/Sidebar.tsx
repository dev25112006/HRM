'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AuthUser } from '@/lib/auth';
import { BrandLogo } from '@/components/branding/BrandLogo';
import { GraduationCap, LifeBuoy, Laptop } from 'lucide-react';
import {
  IconDashboard,
  IconEmployees,
  IconAttendance,
  IconLeave,
  IconPayroll,
  IconRecruitment,
  IconVendors,
  IconReports,
  IconSettings,
  IconLogOut,
} from '@/components/ui/icons';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  disabled?: boolean;
  permission?: string;
  module?: string;
}

const mainNav: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: IconDashboard, module: 'dashboard' },
  { href: '/employees', label: 'Employees', icon: IconEmployees, permission: 'employees.view', module: 'employees' },
  { href: '/attendance', label: 'Attendance', icon: IconAttendance, permission: 'attendance.view', module: 'attendance' },
  { href: '/leave', label: 'Leave', icon: IconLeave, permission: 'leave.view', module: 'leave' },
  { href: '/payroll', label: 'Payroll', icon: IconPayroll, permission: 'payroll.view', module: 'payroll' },
  { href: '/recruitment', label: 'Recruitment', icon: IconRecruitment, permission: 'recruitment.view.dashboard', module: 'recruitment' },
  { href: '/vendors', label: 'Vendors', icon: IconVendors, permission: 'vendors.view', module: 'vendors' },
  { href: '/reports', label: 'Reports', icon: IconReports, permission: 'reports.view', module: 'reports' },
  { href: '/assets', label: 'Asset Management', icon: Laptop, permission: 'assets.manage', module: 'asset-management' },
  { href: '/helpdesk', label: 'Employee Helpdesk', icon: LifeBuoy, permission: 'helpdesk.manage', module: 'employee-helpdesk' },
  { href: '/training', label: 'Training & Development', icon: GraduationCap, permission: 'training.manage', module: 'training-development' },
];

const settingsNav: NavItem[] = [
  { href: '/settings', label: 'Settings', icon: IconSettings, module: 'settings' },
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
  const pathname = usePathname() || '/';

  const isActive = (href: string) => {
    if (href === '/documents') return pathname === href;
    if (href === '/') return pathname === '/';
    return pathname.startsWith(href);
  };

  const employeePrimaryNav: NavItem[] = [
    { href: '/employee/dashboard', label: 'Dashboard', icon: IconDashboard, module: 'dashboard' },
    { href: '/employee/profile', label: 'My Profile', icon: IconEmployees, module: 'employees' },
    { href: '/attendance', label: 'Attendance', icon: IconAttendance, module: 'attendance' },
    { href: '/leave', label: 'Leave', icon: IconLeave, module: 'leave' },
    { href: '/payroll', label: 'Payslips', icon: IconPayroll, module: 'payroll' },
    { href: '/documents', label: 'Documents', icon: IconEmployees, module: 'documents' },
    { href: '/reports', label: 'My Reports', icon: IconReports, module: 'reports' },
    { href: '/assets', label: 'Asset Management', icon: Laptop, module: 'asset-management' },
    { href: '/helpdesk', label: 'Helpdesk', icon: LifeBuoy, module: 'employee-helpdesk' },
    { href: '/training', label: 'Training & Development', icon: GraduationCap, module: 'training-development' },
  ];
  const entitled = (module: string) => user?.planModules == null || user.planModules.includes(module);
  const hasNavigationPermission = (item: NavItem) => !item.permission
    || user?.permissions.includes(item.permission)
    || (item.href === '/reports' && user?.role === 'platform_admin' && user.permissions.includes('platform.tenants.view'));
  const navigation = user?.role === 'employee'
    ? employeePrimaryNav.filter((item) => !item.module || entitled(item.module))
    : [...mainNav.filter((item) => hasNavigationPermission(item) && (!item.module || entitled(item.module))),
      ...(user && ['org_admin', 'hr_manager'].includes(user.role ?? '') && user.permissions.includes('subscriptions.view')
        ? [{ href: '/subscription', label: 'Subscription', icon: IconSettings } as NavItem]
        : []),
      ...(entitled('documents') && (user?.role === 'org_admin' || user?.permissions.includes('documents.view') || user?.permissions.includes('documents.self'))
        ? [{ href: '/documents', label: 'Documents', icon: IconEmployees } as NavItem]
        : [])];

  return (
    <>
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex shrink-0 flex-col bg-sidebar text-sidebar-foreground shadow-xl transition-all duration-200 md:static md:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'} ${collapsed ? 'w-64 md:w-16' : 'w-64'}`}>
        <div className={`flex h-16 items-center gap-3 border-b border-white/10 ${collapsed ? 'justify-center px-1' : 'px-5'}`}>
          <BrandLogo
            className={`rounded-md ${collapsed ? 'h-4 w-14 md:h-4 md:w-14' : 'h-11 w-44'} ${collapsed ? 'md:mx-auto' : ''}`}
            label
            priority
          />
          <div className={`min-w-0 ${collapsed ? 'md:hidden' : ''}`}>
              <p className="truncate text-xs text-slate-400">{user?.organization?.name ?? 'Acme Corp.'}</p>
          </div>
          {onToggleCollapse && (
            <button
              type="button"
              className={`${collapsed ? 'ml-auto md:mx-auto' : 'ml-auto'} rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-brand-400`}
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

        <nav className={`flex flex-1 flex-col overflow-y-auto py-4 ${collapsed ? 'px-3 md:px-2' : 'px-3'}`}>
          <ul className="space-y-1">
            {navigation.map((item) => {
              const active = isActive(item.href);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    title={collapsed ? item.label : undefined}
                    aria-label={collapsed ? item.label : undefined}
                    className={`group relative flex items-center rounded-lg py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-brand-400 ${collapsed ? 'gap-3 px-3 md:justify-center md:px-0' : 'gap-3 px-3'} ${
                      active
                        ? 'bg-brand-500/15 text-white'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                    }`}
                    aria-current={active ? 'page' : undefined}
                    onClick={onClose}
                  >
                    <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span className={`truncate ${collapsed ? 'md:hidden' : ''}`}>{item.label}</span>
                    {active && (
                      <span className={`h-1.5 w-1.5 rounded-full bg-brand-400 ${collapsed ? 'absolute right-1' : 'ml-auto'}`} aria-hidden="true" />
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className={`${collapsed ? 'mt-3 md:mt-3' : 'mt-6'} border-t border-white/10 pt-4`}>
            <p className={`px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 ${collapsed ? 'md:hidden' : ''}`}>
              Company
            </p>
            <ul className="space-y-1">
              {settingsNav.filter((item) => !item.module || entitled(item.module)).map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      title={collapsed ? item.label : undefined}
                      aria-label={collapsed ? item.label : undefined}
                      className={`group relative flex items-center py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-brand-400 ${collapsed ? 'gap-3 px-3 md:justify-center md:px-0' : 'gap-3 px-3'} ${
                        active
                          ? 'bg-brand-500/15 text-white'
                          : 'text-slate-300 hover:bg-white/5 hover:text-white'
                      }`}
                      aria-current={active ? 'page' : undefined}
                      onClick={onClose}
                    >
                      <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span className={`truncate ${collapsed ? 'md:hidden' : ''}`}>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="mt-auto border-t border-white/10 pt-4">
            <div className={`flex items-center gap-3 rounded-lg py-2 ${collapsed ? 'px-3 md:justify-center md:px-0' : 'px-3'}`}>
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
                  <span className={`flex h-9 w-9 items-center justify-center rounded-full bg-slate-700 text-sm font-semibold text-white ${collapsed ? 'md:hidden' : ''}`}>
                      {initials}
                  </span>
                  <div className={`min-w-0 flex-1 ${collapsed ? 'md:hidden' : ''}`}>
                        <p className="truncate text-sm font-medium text-white">{displayName ?? 'Not signed in'}</p>
                        <p className="truncate text-xs text-slate-400">{user?.role ?? 'Guest'}</p>
                  </div>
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
              title={collapsed ? 'Sign out' : undefined}
              aria-label={collapsed ? 'Sign out' : undefined}
              className={`mt-1 flex w-full items-center rounded-lg py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-white/5 hover:text-white focus-visible:ring-2 focus-visible:ring-brand-400 ${collapsed ? 'gap-3 px-3 md:justify-center md:px-0' : 'gap-3 px-3'}`}
            >
              <IconLogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className={collapsed ? 'md:hidden' : ''}>Sign out</span>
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
