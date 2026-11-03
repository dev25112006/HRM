'use client';

import { useState } from 'react';

const ORGS = [
  { id: 'org-1', name: 'Acme Corporation', slug: 'acme' },
  { id: 'org-2', name: 'Globex Industries', slug: 'globex' },
  { id: 'org-3', name: 'Initech Solutions', slug: 'initech' },
];

export function OrgSwitcher() {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(ORGS[0]!);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary/40"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-primary text-[11px] font-bold text-primary-foreground">
          {selected.name.charAt(0)}
        </span>
        <span className="hidden max-w-[140px] truncate sm:inline">{selected.name}</span>
        <svg className="h-4 w-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && (
        <>
          <button type="button" className="fixed inset-0 z-30 cursor-default" aria-label="Close" onClick={() => setOpen(false)} />
          <div className="absolute left-0 z-40 mt-2 w-64 animate-scale-in rounded-xl border border-border bg-card p-1 shadow-dropdown">
            <p className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Organizations
            </p>
            <ul role="listbox" className="space-y-0.5">
              {ORGS.map((org) => (
                <li key={org.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(org);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                      selected.id === org.id
                        ? 'bg-primary/10 text-primary'
                        : 'text-foreground hover:bg-muted'
                    }`}
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-md bg-muted text-xs font-semibold">
                      {org.name.charAt(0)}
                    </span>
                    <span className="flex-1 truncate text-left">{org.name}</span>
                    {selected.id === org.id && (
                      <svg className="h-4 w-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-1 border-t border-border p-1">
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                onClick={() => setOpen(false)}
              >
                + Create organization
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
