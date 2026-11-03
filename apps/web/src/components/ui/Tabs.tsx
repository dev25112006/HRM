'use client';

import { useState } from 'react';

export interface TabItem {
  id: string;
  label: string;
  content: React.ReactNode;
  disabled?: boolean;
}

export function Tabs({
  items,
  defaultTab,
  onChange,
  variant = 'underline',
}: {
  items: TabItem[];
  defaultTab?: string;
  onChange?: (id: string) => void;
  variant?: 'underline' | 'pill';
}) {
  const [active, setActive] = useState(defaultTab || items[0]?.id);

  const handle = (id: string) => {
    setActive(id);
    onChange?.(id);
  };

  return (
    <div>
      <div
        className={`flex gap-1 ${
          variant === 'underline' ? 'border-b border-border' : 'rounded-lg bg-muted p-1'
        }`}
        role="tablist"
      >
        {items.map((item) => {
          const isActive = active === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              disabled={item.disabled}
              onClick={() => handle(item.id)}
              className={`px-3 py-2 text-sm font-medium transition-colors disabled:opacity-50 ${
                variant === 'underline'
                  ? `border-b-2 -mb-px ${
                      isActive
                        ? 'border-primary text-primary'
                        : 'border-transparent text-muted-foreground hover:text-foreground'
                    }`
                  : `rounded-md ${
                      isActive ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                    }`
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      <div className="pt-4" role="tabpanel">
        {items.find((i) => i.id === active)?.content}
      </div>
    </div>
  );
}
