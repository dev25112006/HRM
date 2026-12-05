'use client';

import { useCallback, useEffect, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { useTheme } from '@/components/providers/ThemeProvider';
import { GlobalSearch } from './GlobalSearch';
import { Notifications } from './Notifications';
import { ProfileMenu } from './ProfileMenu';
import { AuthUser } from '@/lib/auth';
import { IconMenu, IconSun, IconMoon, IconSearch, IconX } from '@/components/ui/icons';
import { apiFetch } from '@/lib/http';
import Link from 'next/link';

type StoredNotification = { id: string; title: string; message: string; eventType: string; createdAt: string; readAt: string | null; relatedEntityType?: string | null; relatedEntityId?: string | null };
const API = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, '') ?? 'http://localhost:4000';
const API_SOCKET_PATH = API.endsWith('/backend') ? '/backend/socket.io' : '/socket.io';

export function Topbar({
  onMenuClick,
  user,
  onLogout,
}: {
  onMenuClick: () => void;
  user?: AuthUser | null;
  onLogout?: () => void;
}) {
  const { theme, toggleTheme } = useTheme();
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifications, setNotifications] = useState<StoredNotification[]>([]);
  const [toasts, setToasts] = useState<StoredNotification[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(true);
  const [notificationError, setNotificationError] = useState('');
  const loadNotifications = useCallback(async () => {
    if (!user?.organization) { setNotificationsLoading(false); return; }
    setNotificationsLoading(true);
    try { const response = await apiFetch('/notifications'); if (!response.ok) throw new Error('Notifications are temporarily unavailable.'); setNotifications(await response.json()); setNotificationError(''); }
    catch { setNotificationError('Notifications are temporarily unavailable.'); }
    finally { setNotificationsLoading(false); }
  }, [user?.organization]);
  useEffect(() => {
    void loadNotifications();
    if (!user?.organization) return;
    const socket: Socket = io(new URL('/notifications', API).toString(), { path: API_SOCKET_PATH, withCredentials: true, transports: ['websocket', 'polling'], reconnection: true });
    socket.on('connect', () => void loadNotifications());
    socket.on('notification', (item: StoredNotification) => {
      setNotifications((current) => current.some((n) => n.id === item.id) ? current : [item, ...current].slice(0, 100));
      setToasts((current) => [item, ...current].slice(0, 4));
      window.setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== item.id)), item.eventType.includes('ATTENDANCE') ? 20000 : 12000);
    });
    return () => { socket.disconnect(); };
  }, [loadNotifications, user?.organization]);
  const markAllRead = async () => { await apiFetch('/notifications/read-all', { method: 'PATCH' }); setNotifications((prev) => prev.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() }))); };
  const markRead = async (id: string) => { await apiFetch(`/notifications/${id}/read`, { method: 'PATCH' }); setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, readAt: n.readAt ?? new Date().toISOString() } : n)); };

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
            aria-pressed={theme === 'dark'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <IconSun className="h-5 w-5" /> : <IconMoon className="h-5 w-5" />}
          </button>
          <Notifications
            notifications={notifications}
            onMarkAllRead={markAllRead}
            onMarkRead={markRead}
            error={notificationError}
            loading={notificationsLoading}
          />
          <ProfileMenu user={user} onLogout={onLogout} />
        </div>
      </header>
      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
      <div aria-live="polite" className="fixed bottom-4 right-4 z-[60] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-3">{toasts.map((item) => {
        const href = item.relatedEntityType === 'LeaveApplication' ? `/leave?application=${encodeURIComponent(item.relatedEntityId ?? '')}` : item.relatedEntityType === 'AttendanceRecord' ? '/attendance' : item.relatedEntityType === 'OrganizationMembership' ? '/settings/account-access' : null;
        return <div key={item.id} className="animate-scale-in rounded-xl border border-border bg-card p-4 shadow-dropdown"><div className="flex items-start gap-3"><span className="mt-0.5 text-primary" aria-hidden="true">{item.eventType.includes('LEAVE') ? '◷' : item.eventType.includes('ATTENDANCE') ? '◉' : '●'}</span><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{item.title}</p><p className="mt-1 text-xs text-muted-foreground">{item.message}</p><p className="mt-1 text-[11px] text-muted-foreground">{new Date(item.createdAt).toLocaleTimeString()}</p>{href && <Link href={href} onClick={() => setToasts((current) => current.filter((toast) => toast.id !== item.id))} className="mt-2 inline-block text-xs font-medium text-primary hover:underline">Open update</Link>}</div><button type="button" aria-label="Dismiss notification" onClick={() => setToasts((current) => current.filter((toast) => toast.id !== item.id))} className="rounded p-1 text-muted-foreground hover:bg-muted"><IconX className="h-4 w-4" /></button></div></div>;
      })}</div>
    </>
  );
}
