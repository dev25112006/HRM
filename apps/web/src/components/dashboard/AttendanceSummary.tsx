'use client';

import type { AttendanceSummary as AttendanceSummaryData } from '@/lib/attendance';
import { Badge } from '@/components/ui/Badge';

interface AttendanceSummaryProps {
  summary: AttendanceSummaryData | null;
  loading: boolean;
  error: string | null;
}

export function AttendanceSummary({ summary, loading, error }: AttendanceSummaryProps) {
  const dateLabel = summary
    ? new Date(`${summary.date}T00:00:00`).toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
      })
    : 'Today';
  const denominator = summary?.totalEmployees ?? 0;
  const metrics = summary
    ? [
        { label: 'Present', value: summary.present, bar: 'bg-success' },
        { label: 'Absent', value: summary.absent, bar: 'bg-danger' },
        { label: 'Late', value: summary.late, bar: 'bg-warning' },
      ].map((metric) => ({
        ...metric,
        pct: denominator > 0 ? Math.round((metric.value / denominator) * 100) : 0,
      }))
    : [];

  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-card">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">Attendance analytics</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Organization attendance summary for {dateLabel.toLowerCase()}.
          </p>
        </div>
        <Badge variant="info">Daily summary</Badge>
      </div>

      {loading ? (
        <p className="py-8 text-center text-sm text-muted-foreground" role="status">
          Loading attendance summary…
        </p>
      ) : error ? (
        <p className="rounded-lg border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger" role="alert">
          Attendance summary unavailable: {error}
        </p>
      ) : !summary ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          Attendance summary is unavailable.
        </p>
      ) : (
        <>
          <p className="mb-4 text-xs text-muted-foreground">
            {summary.totalRecords} records for {summary.totalEmployees} employees
          </p>
          <div className="mb-6 space-y-3">
            {metrics.map((row) => (
              <div key={row.label}>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="font-medium text-foreground">{row.label}</span>
                  <span className="font-semibold text-foreground">
                    {row.value} <span className="text-muted-foreground">({row.pct}%)</span>
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${row.bar}`}
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-dashed border-border p-4">
              <p className="text-sm font-medium text-foreground">Attendance trend</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Unavailable: the API provides a daily summary, not weekly or monthly trend data.
              </p>
            </div>
            <div className="rounded-lg border border-dashed border-border p-4">
              <p className="text-sm font-medium text-foreground">Department attendance</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Unavailable: the API does not provide department-level attendance aggregates.
              </p>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
