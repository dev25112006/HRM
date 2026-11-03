'use client';

import { useState } from 'react';
import { IconSearch, IconX } from '@/components/ui/icons';

export function SearchInput({
  value: controlledValue,
  onChange,
  onSearch,
  placeholder = 'Search…',
  className = '',
}: {
  value?: string;
  onChange?: (value: string) => void;
  onSearch?: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const [internal, setInternal] = useState(controlledValue ?? '');
  const value = controlledValue !== undefined ? controlledValue : internal;

  const update = (v: string) => {
    if (controlledValue === undefined) setInternal(v);
    onChange?.(v);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSearch?.(value);
      }}
      className={`relative ${className}`}
    >
      <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <input
        type="search"
        value={value}
        onChange={(e) => update(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-border bg-card py-2 pl-10 pr-9 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
      />
      {value && (
        <button
          type="button"
          onClick={() => update('')}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Clear search"
        >
          <IconX className="h-3.5 w-3.5" />
        </button>
      )}
    </form>
  );
}
