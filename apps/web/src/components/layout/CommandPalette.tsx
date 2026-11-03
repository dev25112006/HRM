'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { IconSearch, IconDashboard, IconEmployees, IconAttendance, IconLeave, IconSettings } from '@/components/ui/icons';

interface Command {
  id: string;
  label: string;
  hint?: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const COMMANDS: Command[] = [
  { id: 'dashboard', label: 'Go to Dashboard', hint: 'Overview', href: '/dashboard', icon: IconDashboard },
  { id: 'employees', label: 'Go to Employees', hint: 'People', href: '/employees', icon: IconEmployees },
  { id: 'attendance', label: 'Go to Attendance', hint: 'Time', href: '/attendance', icon: IconAttendance },
  { id: 'leave', label: 'Go to Leave', hint: 'Requests', href: '/leave', icon: IconLeave },
  { id: 'settings', label: 'Go to Settings', hint: 'Configuration', href: '/settings', icon: IconSettings },
  { id: 'profile', label: 'Go to Profile', hint: 'Account', href: '/profile', icon: IconEmployees },
];

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COMMANDS;
    return COMMANDS.filter(
      (c) => c.label.toLowerCase().includes(q) || (c.hint || '').toLowerCase().includes(q)
    );
  }, [query]);

  const close = useCallback(() => {
    setOpen(false);
    setQuery('');
    setActiveIndex(0);
  }, []);

  const run = useCallback(
    (cmd: Command) => {
      close();
      router.push(cmd.href);
    },
    [close, router]
  );

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape' && open) {
        close();
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open, close]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => Math.min(i + 1, filtered.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => Math.max(i - 1, 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const cmd = filtered[activeIndex];
        if (cmd) run(cmd);
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open, filtered, activeIndex, run]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4" role="dialog" aria-modal="true">
      <button type="button" className="absolute inset-0 bg-black/40 backdrop-blur-sm" aria-label="Close command palette" onClick={close} />
      <div className="relative w-full max-w-xl animate-scale-in overflow-hidden rounded-2xl border border-border bg-card shadow-dropdown">
        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <IconSearch className="h-4 w-4 text-muted-foreground" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search commands, pages…"
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
            aria-label="Command search"
          />
          <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:inline">Esc</kbd>
        </div>
        <ul className="max-h-80 overflow-y-auto p-2" role="listbox">
          {filtered.length === 0 && (
            <li className="px-3 py-6 text-center text-sm text-muted-foreground">No results found.</li>
          )}
          {filtered.map((cmd, idx) => {
            const Icon = cmd.icon;
            const active = idx === activeIndex;
            return (
              <li key={cmd.id}>
                <button
                  type="button"
                  onClick={() => run(cmd)}
                  onMouseEnter={() => setActiveIndex(idx)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                    active ? 'bg-primary/10 text-primary' : 'text-foreground hover:bg-muted'
                  }`}
                  role="option"
                  aria-selected={active}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="flex-1 font-medium">{cmd.label}</span>
                  {cmd.hint && <span className="text-xs text-muted-foreground">{cmd.hint}</span>}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center justify-between border-t border-border px-4 py-2 text-[11px] text-muted-foreground">
          <span>↑↓ navigate · ↵ select</span>
          <span>Ctrl+K to toggle</span>
        </div>
      </div>
    </div>
  );
}
