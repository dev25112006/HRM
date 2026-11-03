'use client';

import { Badge } from '@/components/ui/Badge';
import { MOCK_EVENTS } from '@/lib/mockData';

const typeStyles: Record<string, string> = {
  birthday: 'bg-warning/10 text-warning',
  anniversary: 'bg-primary/10 text-primary',
  holiday: 'bg-success/10 text-success',
};

const typeLabels: Record<string, string> = {
  birthday: 'Birthday',
  anniversary: 'Anniversary',
  holiday: 'Holiday',
};

export function UpcomingEvents() {
  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-card">
      <div className="mb-5 flex items-start justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">Upcoming events</h2>
          <p className="mt-1 text-sm text-muted-foreground">Birthdays, anniversaries and holidays.</p>
        </div>
        <Badge variant="info">Next 10 days</Badge>
      </div>
      <ul className="space-y-3">
        {MOCK_EVENTS.map((e) => (
          <li key={e.id} className="flex items-center gap-3">
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-semibold ${typeStyles[e.type]}`}>
              {e.date.split(' ')[1] || e.date}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{e.title}</p>
              <p className="truncate text-xs text-muted-foreground">
                {e.person ? `${e.person} · ` : ''}{e.date}
              </p>
            </div>
            <Badge variant={e.type === 'holiday' ? 'success' : e.type === 'birthday' ? 'warning' : 'info'}>
              {typeLabels[e.type]}
            </Badge>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-muted-foreground">Demo event fixtures.</p>
    </section>
  );
}
