'use client';

import { Badge } from '@/components/ui/Badge';
import { IconClock, IconUser, IconMail, IconCheckCircle } from '@/components/ui/icons';
import { MOCK_ACTIVITIES } from '@/lib/mockData';

const activityIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  'check-in': IconClock,
  'leave-request': IconMail,
  approval: IconCheckCircle,
  update: IconUser,
  system: IconClock,
};

/**
 * Recent activity feed. Lists recent HRM events with time, actor and type.
 * Data is mock and labelled as such.
 */
export function RecentActivity() {
  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-card">
      <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">Recent activity</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Latest events across the organization.
          </p>
        </div>
        <Badge variant="info">Demo feed</Badge>
      </div>

      <ul className="divide-y divide-border" role="list" aria-label="Recent activity">
        {MOCK_ACTIVITIES.map((activity) => {
          const Icon = activityIcons[activity.type] ?? IconClock;
          const tint =
            activity.type === 'check-in'
              ? 'bg-success/10 text-success'
              : activity.type === 'leave-request'
                ? 'bg-warning/10 text-warning'
                : activity.type === 'approval'
                  ? 'bg-primary/10 text-primary'
                  : activity.type === 'system'
                    ? 'bg-primary/10 text-primary'
                    : 'bg-muted text-muted-foreground';

          return (
            <li key={activity.id} className="flex items-start gap-3 py-3">
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tint}`}>
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-foreground">
                  <span className="font-semibold text-foreground">{activity.user}</span>{' '}
                  <span className="text-muted-foreground">{activity.action}</span>{' '}
                  <span className="font-medium text-foreground">{activity.entity}</span>
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">{activity.time}</p>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-xs text-muted-foreground">
        Demo activity fixtures. No audit events are fabricated from live data.
      </p>
    </section>
  );
}