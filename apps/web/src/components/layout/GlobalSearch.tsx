'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { IconSearch } from '@/components/ui/icons';
import { Badge } from '@/components/ui/Badge';

interface Result {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  href: string;
}

const SAMPLE: Result[] = [
  { id: 'r1', title: 'Alice Johnson', subtitle: 'Engineering · Senior Engineer', category: 'Employees', href: '/employees' },
  { id: 'r2', title: 'Bob Smith', subtitle: 'Sales · Account Executive', category: 'Employees', href: '/employees' },
  { id: 'r3', title: 'Annual Leave Policy', subtitle: 'Leave · Policy', category: 'Documents', href: '/leave' },
  { id: 'r4', title: 'Attendance Report Q3', subtitle: 'Reports · Analytics', category: 'Reports', href: '/reports' },
  { id: 'r5', title: 'Open Positions', subtitle: 'Recruitment · Jobs', category: 'Recruitment', href: '/recruitment' },
];

export function GlobalSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open, onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SAMPLE;
    return SAMPLE.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.subtitle.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
    );
  }, [query]);

  const categories = useMemo(() => {
    const set = new Set(results.map((r) => r.category));
    return Array.from(set);
  }, [results]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4" role="dialog" aria-modal="true">
      <button type="button" className="absolute inset-0 bg-black/40 backdrop-blur-sm" aria-label="Close search" onClick={onClose} />
      <div className="relative w-full max-w-2xl animate-scale-in overflow-hidden rounded-2xl border border-border bg-card shadow-dropdown">
        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <IconSearch className="h-4 w-4 text-muted-foreground" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people, documents, reports…"
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
            aria-label="Global search"
          />
          <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:inline">Esc</kbd>
        </div>
        <div className="max-h-[60vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="px-3 py-10 text-center text-sm text-muted-foreground">No results found.</div>
          ) : (
            categories.map((cat) => (
              <div key={cat} className="mb-2">
                <p className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {cat}
                </p>
                <ul>
                  {results
                    .filter((r) => r.category === cat)
                    .map((r) => (
                      <li key={r.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            router.push(r.href);
                          }}
                          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-muted"
                        >
                          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-xs font-semibold text-foreground">
                            {r.title.charAt(0)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-foreground">{r.title}</p>
                            <p className="truncate text-xs text-muted-foreground">{r.subtitle}</p>
                          </div>
                          <Badge variant="default">{r.category}</Badge>
                        </button>
                      </li>
                    ))}
                </ul>
              </div>
            ))
          )}
        </div>
        <div className="border-t border-border px-4 py-2 text-[11px] text-muted-foreground">
          Sample results · API wiring pending
        </div>
      </div>
    </div>
  );
}
