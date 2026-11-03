'use client';

import { Badge } from '@/components/ui/Badge';
import { IconBuilding } from '@/components/ui/icons';
import { MOCK_DEPARTMENTS } from '@/lib/mockData';

/**
 * Department-wise employee overview. Shows headcount vs capacity per
 * department with a fill bar. Data is mock.
 */
export function DepartmentOverview() {
  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-card">
      <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">Department overview</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Headcount versus capacity across departments.
          </p>
        </div>
        <Badge variant="info">Headcount vs capacity</Badge>
      </div>

      <div className="space-y-4">
        {MOCK_DEPARTMENTS.map((dept) => {
          const fill =
            dept.capacity > 0 ? Math.min(100, Math.round((dept.employeeCount / dept.capacity) * 100)) : 0;
          const barColor =
            fill >= 95 ? 'bg-warning' : fill >= 75 ? 'bg-primary' : 'bg-success';
          const trendVariant =
            dept.trend === 'up' ? 'success' : dept.trend === 'down' ? 'danger' : 'default';

          return (
            <div key={dept.id} className="rounded-lg p-1 transition-colors hover:bg-muted">
              <div className="mb-1.5 flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <IconBuilding className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="truncate text-sm font-medium text-foreground">{dept.name}</span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-sm font-semibold tabular-nums text-foreground">
                    {dept.employeeCount}
                    <span className="text-muted-foreground"> / {dept.capacity}</span>
                  </span>
                  <Badge variant={trendVariant}>{dept.trend.charAt(0).toUpperCase() + dept.trend.slice(1)}</Badge>
                </div>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                  style={{ width: `${fill}%` }}
                  role="img"
                  aria-label={`${fill}% capacity`}
                />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{fill}% capacity</p>
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        Demo department fixtures. Capacity and trend are illustrative only.
      </p>
    </section>
  );
}