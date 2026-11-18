'use client';

import { Badge } from '@/components/ui/Badge';
import { IconBuilding } from '@/components/ui/icons';

export function DepartmentOverview() {
  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-card">
      <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">Department overview</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Organization department workforce metrics.
          </p>
        </div>
        <Badge variant="default">Unavailable</Badge>
      </div>

      <div className="flex min-h-40 flex-col items-center justify-center rounded-lg border border-dashed border-border bg-muted/20 px-4 py-8 text-center">
        <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <IconBuilding className="h-5 w-5" aria-hidden="true" />
        </span>
        <p className="text-sm font-medium text-foreground">Department metrics are unavailable</p>
        <p className="mt-1 max-w-md text-xs text-muted-foreground">
          The current tenant APIs do not provide department headcount, capacity, or trend aggregates.
          No sample figures are shown.
        </p>
      </div>
    </section>
  );
}
