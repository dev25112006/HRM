'use client';

import { Badge } from '@/components/ui/Badge';
import { MOCK_DEPARTMENTS, MOCK_EMPLOYMENT_STATUS } from '@/lib/mockData';

export function WorkforceAnalytics() {
  const total = MOCK_EMPLOYMENT_STATUS.reduce((s, e) => s + e.value, 0);
  const headcount = MOCK_DEPARTMENTS.reduce((s, d) => s + d.employeeCount, 0);
  const capacity = MOCK_DEPARTMENTS.reduce((s, d) => s + d.capacity, 0);

  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-card">
      <div className="mb-5 flex items-start justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">Workforce analytics</h2>
          <p className="mt-1 text-sm text-muted-foreground">Department distribution, status and headcount.</p>
        </div>
        <Badge variant="info">Headcount</Badge>
      </div>

      {/* Employment status */}
      <div className="mb-6">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Employment status</p>
        <div className="space-y-2">
          {MOCK_EMPLOYMENT_STATUS.map((s) => {
            const pct = Math.round((s.value / total) * 100);
            return (
              <div key={s.label} className="flex items-center gap-3">
                <span className="w-24 text-sm text-foreground">{s.label}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <div className={`h-full rounded-full ${s.color}`} style={{ width: `${pct}%` }} />
                </div>
                <span className="w-16 text-right text-xs tabular-nums text-muted-foreground">
                  {s.value} ({pct}%)
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Department distribution */}
      <div className="mb-6">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Department distribution</p>
        <div className="space-y-2">
          {MOCK_DEPARTMENTS.map((d) => {
            const pct = Math.round((d.employeeCount / headcount) * 100);
            return (
              <div key={d.id} className="flex items-center gap-3">
                <span className="w-32 truncate text-sm text-foreground">{d.name}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                </div>
                <span className="w-16 text-right text-xs tabular-nums text-muted-foreground">
                  {d.employeeCount}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Headcount summary */}
      <div className="grid grid-cols-3 gap-3 rounded-lg border border-border bg-muted/30 p-4 text-center">
        <div>
          <p className="text-xs text-muted-foreground">Headcount</p>
          <p className="mt-1 text-lg font-semibold text-foreground">{headcount}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Capacity</p>
          <p className="mt-1 text-lg font-semibold text-foreground">{capacity}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Utilization</p>
          <p className="mt-1 text-lg font-semibold text-foreground">{Math.round((headcount / capacity) * 100)}%</p>
        </div>
      </div>

      <p className="mt-4 text-xs text-muted-foreground">Demo workforce fixtures.</p>
    </section>
  );
}
