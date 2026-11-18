'use client';

import type { EmployeeStats } from '@/lib/employees';
import { Badge } from '@/components/ui/Badge';

interface WorkforceAnalyticsProps {
  stats: EmployeeStats | null;
  loading: boolean;
  error: string | null;
}

export function WorkforceAnalytics({ stats, loading, error }: WorkforceAnalyticsProps) {
  const workforceMetrics = stats
    ? [
        { label: 'Active employees', value: stats.active },
        { label: 'On leave', value: stats.onLeave },
        { label: 'New joiners (30 days)', value: stats.newJoiners },
      ]
    : [];

  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-card">
      <div className="mb-5 flex items-start justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">Workforce analytics</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Organization-scoped employee statistics.
          </p>
        </div>
        <Badge variant="info">Live API data</Badge>
      </div>

      <div className="mb-6">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Available workforce metrics
        </p>
        {loading ? (
          <p className="text-sm text-muted-foreground" role="status">Loading workforce metrics…</p>
        ) : error ? (
          <p className="text-sm text-danger" role="alert">Workforce metrics unavailable: {error}</p>
        ) : stats ? (
          <div className="space-y-2">
            {workforceMetrics.map((metric) => (
              <div key={metric.label} className="flex items-center justify-between rounded-lg bg-muted/30 px-3 py-2">
                <span className="text-sm text-foreground">{metric.label}</span>
                <span className="text-sm font-semibold tabular-nums text-foreground">{metric.value}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Workforce metrics are unavailable.</p>
        )}
      </div>

      <div className="mb-6 rounded-lg border border-dashed border-border p-4">
        <p className="text-sm font-medium text-foreground">Employment type and department distribution</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Unavailable: the current employee statistics API does not provide these breakdowns.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3 rounded-lg border border-border bg-muted/30 p-4 text-center">
        <div>
          <p className="text-xs text-muted-foreground">Headcount</p>
          <p className="mt-1 text-lg font-semibold text-foreground">
            {loading ? '…' : stats?.total ?? '—'}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Capacity</p>
          <p className="mt-1 text-lg font-semibold text-foreground">Unavailable</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Utilization</p>
          <p className="mt-1 text-lg font-semibold text-foreground">Unavailable</p>
        </div>
      </div>
    </section>
  );
}
