'use client';

import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { MOCK_ATTENDANCE_TREND } from '@/lib/mockData';

const WEEKLY = MOCK_ATTENDANCE_TREND;
const MONTHLY = [
  { day: 'Week 1', present: 410, absent: 48, late: 22 },
  { day: 'Week 2', present: 425, absent: 42, late: 18 },
  { day: 'Week 3', present: 438, absent: 36, late: 16 },
  { day: 'Week 4', present: 420, absent: 44, late: 20 },
];

const DEPT_ATTENDANCE = [
  { name: 'Engineering', present: 320, total: 342 },
  { name: 'Sales', present: 200, total: 218 },
  { name: 'Human Resources', present: 90, total: 94 },
  { name: 'Marketing', present: 110, total: 126 },
  { name: 'Finance', present: 82, total: 88 },
  { name: 'Operations', present: 148, total: 156 },
];

export function AttendanceSummary() {
  const [range, setRange] = useState<'week' | 'month'>('week');
  const data = range === 'week' ? WEEKLY : MONTHLY;

  const totals = useMemo(() => {
    const present = data.reduce((s, d) => s + d.present, 0);
    const absent = data.reduce((s, d) => s + d.absent, 0);
    const late = data.reduce((s, d) => s + d.late, 0);
    const total = present + absent + late;
    return { present, absent, late, total };
  }, [data]);

  const max = Math.max(...data.map((d) => d.present + d.absent + d.late), 1);

  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-card">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">Attendance analytics</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Trend, breakdown and department-wise attendance.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant={range === 'week' ? 'solid' : 'outline'} size="sm" onClick={() => setRange('week')}>
            Weekly
          </Button>
          <Button variant={range === 'month' ? 'solid' : 'outline'} size="sm" onClick={() => setRange('month')}>
            Monthly
          </Button>
          <Badge variant="info">{range === 'week' ? 'Last 5 working days' : 'Last 4 weeks'}</Badge>
        </div>
      </div>

      <div className="mb-6 space-y-3">
        {[
          { label: 'Present', value: totals.present, pct: Math.round((totals.present / totals.total) * 100), bar: 'bg-success' },
          { label: 'Absent', value: totals.absent, pct: Math.round((totals.absent / totals.total) * 100), bar: 'bg-danger' },
          { label: 'Late', value: totals.late, pct: Math.round((totals.late / totals.total) * 100), bar: 'bg-warning' },
        ].map((row) => (
          <div key={row.label}>
            <div className="mb-1.5 flex items-center justify-between text-sm">
              <span className="font-medium text-foreground">{row.label}</span>
              <span className="font-semibold text-foreground">
                {row.value} <span className="text-muted-foreground">({row.pct}%)</span>
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
              <div className={`h-full rounded-full transition-all duration-500 ${row.bar}`} style={{ width: `${row.pct}%` }} />
            </div>
          </div>
        ))}
      </div>

      <div className="mb-6">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Attendance trend</p>
        <div className="flex items-end gap-2 sm:gap-4" style={{ height: 140 }}>
          {data.map((d) => {
            const presentH = (d.present / max) * 120;
            const absentH = (d.absent / max) * 120;
            const lateH = (d.late / max) * 120;
            return (
              <div key={d.day} className="flex flex-1 flex-col items-center gap-1">
                <div className="flex w-full items-end justify-center gap-1" style={{ height: 120 }}>
                  <div className="w-2 rounded-t bg-success transition-all" style={{ height: presentH }} title={`Present ${d.present}`} />
                  <div className="w-2 rounded-t bg-danger transition-all" style={{ height: absentH }} title={`Absent ${d.absent}`} />
                  <div className="w-2 rounded-t bg-warning transition-all" style={{ height: lateH }} title={`Late ${d.late}`} />
                </div>
                <span className="text-[10px] text-muted-foreground">{d.day}</span>
              </div>
            );
          })}
        </div>
        <div className="mt-2 flex items-center gap-4 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded bg-success" /> Present</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded bg-danger" /> Absent</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded bg-warning" /> Late</span>
        </div>
      </div>


      <div>
        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Department-wise attendance</p>
        <div className="space-y-2">
          {DEPT_ATTENDANCE.map((d) => {
            const pct = Math.round((d.present / d.total) * 100);
            return (
              <div key={d.name} className="flex items-center gap-3">
                <span className="w-32 truncate text-sm text-foreground">{d.name}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
                </div>
                <span className="w-16 text-right text-xs tabular-nums text-muted-foreground">
                  {d.present}/{d.total}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <p className="mt-4 text-xs text-muted-foreground">
        Demo attendance fixtures. Percentages calculated from sample data.
      </p>
    </section>
  );
}
