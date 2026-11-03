'use client';

import { useState } from 'react';
import { useTheme } from '@/components/providers/ThemeProvider';
import { OrgSwitcher } from './OrgSwitcher';
import { GlobalSearch } from './GlobalSearch';
import { Notifications } from './Notifications';
import { ProfileMenu } from './ProfileMenu';
import { AuthUser } from '@/lib/auth';
import { IconMenu, IconSun, IconMoon, IconSearch, IconPanelLeft } from '@/components/ui/icons';

const MOCK_NOTIFICATIONS = [
  { id: 'n1', title: 'New leave request submitted', time: '10 minutes ago', unread: true, category: 'Leave' },
  { id: 'n2', title: 'Timesheet approved by manager', time: '2 hours ago', unread: true, category: 'Attendance' },
  { id: 'n3', title: 'Payroll cycle completed', time: 'Yesterday', unread: false, category: 'Payroll' },
];

export function Topbar({
  onMenuClick,
  sidebarCollapsed,
  onToggleSidebar,
  user,
  onLogout,
}: {
  onMenuClick: () => void;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  user?: AuthUser | null;
  onLogout?: () => void;
}) {
  const { theme, toggleTheme } = useTheme();
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifications, setNotifications] = useState(MOCK_NOTIFICATIONS);

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  return (
    <>
      <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-card/95 px-4 backdrop-blur md:px-6">
        <button
          type="button"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/40 md:hidden"
          aria-label="Toggle navigation"
          onClick={onMenuClick}
        >
          <IconMenu className="h-5 w-5" />
        </button>

        <button
          type="button"
          className="hidden h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/40 md:flex"
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!sidebarCollapsed}
          onClick={onToggleSidebar}
        >
          <IconPanelLeft className="h-5 w-5" />
        </button>

        <div className="hidden min-w-0 md:block">
          <OrgSwitcher />
        </div>

        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="mx-auto flex h-9 w-full max-w-md items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 text-sm text-muted-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary/40 md:max-w-xl"
          aria-label="Open global search"
        >
          <IconSearch className="h-4 w-4" />
          <span className="flex-1 text-left">Search people, documents, reports…</span>
          <kbd className="hidden rounded border border-border bg-card px-1.5 py-0.5 text-[10px] font-medium sm:inline">⌘K</kbd>
        </button>

        <div className="flex items-center gap-2">
          <span className="hidden text-xs font-medium text-muted-foreground lg:inline">{today}</span>
          <button
            type="button"
            onClick={toggleTheme}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/40"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <IconSun className="h-5 w-5" /> : <IconMoon className="h-5 w-5" />}
          </button>
          <Notifications
            notifications={notifications}
            onMarkAllRead={markAllRead}
          />
          <ProfileMenu user={user} onLogout={onLogout} />
        </div>
      </header>
      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
