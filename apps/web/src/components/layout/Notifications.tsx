'use client';

import { useState } from 'react';
import { IconBell, IconBellOff, IconCheck } from '@/components/ui/icons';

export interface Notification {
  id: string;
  title: string;
  time: string;
  unread: boolean;
  category?: string;
}

export function Notifications({
  notifications,
  onMarkAllRead,
  onMarkRead,
}: {
  notifications: Notification[];
  onMarkAllRead?: () => void;
  onMarkRead?: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const unreadCount = notifications.filter((n) => n.unread).length;

  const categories = Array.from(new Set(notifications.map((n) => n.category || 'General')));

  return (
    <div className="relative" aria-label="Notifications">
      <button
        type="button"
        className="relative flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/40 transition-colors"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((prev) => !prev)}
      >
        {unreadCount > 0 ? <IconBell className="h-5 w-5" /> : <IconBellOff className="h-5 w-5" />}
        {unreadCount > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
        <span className="sr-only">{unreadCount} unread notifications</span>
      </button>

      {open && (
        <>
          <button type="button" className="fixed inset-0 z-30 cursor-default" aria-label="Close" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-40 mt-2 w-80 animate-scale-in overflow-hidden rounded-xl border border-border bg-card shadow-dropdown">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Notifications</h3>
                <p className="text-xs text-muted-foreground">{unreadCount} unread</p>
              </div>
              {unreadCount > 0 && onMarkAllRead && (
                <button
                  type="button"
                  className="text-xs font-medium text-primary hover:underline"
                  onClick={() => {
                    onMarkAllRead();
                  }}
                >
                  Mark all read
                </button>
              )}
            </div>
            <div className="max-h-96 overflow-y-auto">
              {notifications.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm text-muted-foreground">No notifications.</div>
              ) : (
                categories.map((cat) => (
                  <div key={cat}>
                    <p className="sticky top-0 bg-card px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {cat}
                    </p>
                    <ul>
                      {notifications
                        .filter((n) => (n.category || 'General') === cat)
                        .map((n) => (
                          <li key={n.id}>
                            <button
                              type="button"
                              onClick={() => {
                                onMarkRead?.(n.id);
                                setOpen(false);
                              }}
                              className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors ${
                                n.unread ? 'bg-primary/5' : 'hover:bg-muted'
                              }`}
                            >
                              <span
                                className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                                  n.unread ? 'bg-primary' : 'bg-transparent'
                                }`}
                              />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium text-foreground">{n.title}</p>
                                <p className="text-xs text-muted-foreground">{n.time}</p>
                              </div>
                              {!n.unread && <IconCheck className="mt-1 h-3.5 w-3.5 text-muted-foreground" />}
                            </button>
                          </li>
                        ))}
                    </ul>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
