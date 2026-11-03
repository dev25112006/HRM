'use client';

import { useState } from 'react';

import { IconSearch } from '@/components/ui/icons';

/**
 * Header search. Presentational only — no backend wiring. The `onSearch`
 * callback lets a parent wire it to client-side filtering or a future API.
 */
export function SearchBar({
  placeholder = 'Search employees, departments…',
  onSearch,
  value,
}: {
  placeholder?: string;
  onSearch?: (query: string) => void;
  value?: string;
}) {
  const [query, setQuery] = useState(value ?? '');

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onSearch?.(query);
  };

  return (
    <form onSubmit={handleSubmit} className="relative w-full max-w-md">
      <label className="sr-only">Search</label>
      <div className="relative">
        <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" aria-hidden="true" />
        <input
          type="search"
          name="search"
          placeholder={placeholder}
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-200 bg-white text-sm text-slate-700 focus:border-brand-500 focus:ring-1 focus:ring-brand-500 focus:outline-none placeholder:text-slate-400"
          aria-label="Search"
        />
        {query && (
          <button
            type="button"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 focus-visible:ring-2 focus-visible:ring-brand-500"
            onClick={() => {
              setQuery('');
              onSearch?.('');
            }}
            aria-label="Clear search"
          >
            <svg role="img" aria-hidden="true" focusable="false" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>
    </form>
  );
}