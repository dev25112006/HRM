'use client';

import { useEffect, useMemo, useState } from 'react';
import { apiFetch } from '@/lib/http';
import type { AuthUser } from '@/lib/auth';

type Point = { label: string; value: number };
type Workforce = { total: number; active: number; inactive: number; joiners: number; recentJoiners: Array<{ employeeId: string; hireDate: string; user: { firstName: string; lastName: string }; department: { name: string } | null; designation: { name: string } | null }>; byDepartment: Array<{ departmentId: string | null; name: string; count: number }>; byEmploymentType: Array<{ type: string; count: number }>; joinersByMonth: Array<{ month: string; count: number }> };
type Attendance = { totalRecords: number; present: number; absent: number; late: number; attendancePercent: number; history: Array<{ date: string; status: string; checkInAt: string | null; checkOutAt: string | null; employeeProfile: { employeeId: string; user: { firstName: string; lastName: string } } }>; byDepartment: Array<{ department: string; count: number }>; trend: Array<{ date: string; count: number }> };
type Leave = { total: number; byStatus: Array<{ status: string; count: number }>; byType: Array<{ type: string; count: number }>; recentApplications: Array<{ status: string; startDate: string; endDate: string; daysRequested: number; createdAt: string; leaveType: { name: string }; employeeProfile: { employeeId: string; user: { firstName: string; lastName: string } } }> };
type AttendanceSummary = { date: string; totalEmployees: number; present: number; late: number; absent: number; onLeave: number; halfDay: number; earlyLeave: number; notCheckedIn: number };
type Recruitment = { openJobs: number; applicants: number; interviews: number };
type Documents = { completion: { pending: number; missing: number; rejected: number } };
type Payroll = { totals: { processedRecords: number }; byStatus: Array<{ status: string; count: number }> };
type LoadState<T> = { value: T | null; error: string; loading: boolean };

const palette = ['var(--primary)', 'var(--success)', 'var(--warning)', 'var(--danger)', 'var(--muted-foreground)', 'var(--accent)'];

async function fetchReport<T>(path: string, query: string): Promise<T> {
  const response = await apiFetch(`${path}?${query}`);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof body.message === 'string' ? body.message : `Request failed (${response.status})`);
  return body as T;
}

function Card({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return <article className="min-w-0 rounded-xl border border-border bg-card p-5 shadow-sm"><h2 className="font-semibold">{title}</h2><p className="mt-1 text-xs text-muted-foreground">{subtitle}</p><div className="mt-5">{children}</div></article>;
}

function EmptyChart({ text }: { text: string }) { return <div className="flex h-48 items-center justify-center rounded-lg border border-dashed border-border px-4 text-center text-sm text-muted-foreground">{text}</div>; }

function PieChart({ points }: { points: Point[] }) {
  const positive = points.filter((point) => point.value > 0);
  const data = positive.length > 8 ? [...positive.slice(0, 7), { label: 'Other', value: positive.slice(7).reduce((sum, item) => sum + item.value, 0) }] : positive;
  const total = data.reduce((sum, point) => sum + point.value, 0);
  if (!total) return <EmptyChart text="No records in this period." />;
  let acc = 0;
  const stops = data.map((point, index) => {
    const start = (acc / total) * 100; acc += point.value;
    return `${palette[index % palette.length]} ${start}% ${(acc / total) * 100}%`;
  }).join(', ');
  return <div className="flex min-h-48 flex-wrap items-center justify-center gap-6"><div role="img" aria-label={`Distribution pie chart; ${data.map((p) => `${p.label} ${p.value}`).join(', ')}`} className="h-40 w-40 shrink-0 rounded-full" style={{ background: `conic-gradient(${stops})` }}><div className="m-10 flex h-20 w-20 items-center justify-center rounded-full bg-card text-center text-xs text-muted-foreground">{total}<br />total</div></div><ul className="space-y-2 text-sm">{data.slice(0, 7).map((point, index) => <li key={point.label} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: palette[index % palette.length] }} />{point.label}<span className="ml-2 font-semibold">{point.value}</span></li>)}</ul></div>;
}

function BarChart({ points }: { points: Point[] }) {
  const data = points.slice(0, 8); const max = Math.max(1, ...data.map((p) => p.value));
  if (!data.some((p) => p.value > 0)) return <EmptyChart text="No records in this period." />;
  return <div className="space-y-3">{data.map((point) => <div key={point.label} className="grid grid-cols-[minmax(75px,1fr)_3fr_2rem] items-center gap-3 text-xs"><span className="truncate" title={point.label}>{point.label}</span><div className="h-3 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${(point.value / max) * 100}%` }} /></div><span className="text-right font-semibold tabular-nums">{point.value}</span></div>)}</div>;
}

function TrendChart({ points, area = false }: { points: Point[]; area?: boolean }) {
  const data = points.slice(-24);
  if (!data.some((point) => point.value > 0)) return <EmptyChart text="No records in this period." />;
  const width = 600; const height = 170; const pad = 12; const max = Math.max(1, ...data.map((point) => point.value));
  const coords = data.map((point, index) => [pad + (data.length < 2 ? (width - 2 * pad) / 2 : index * (width - 2 * pad) / (data.length - 1)), height - pad - (point.value / max) * (height - 2 * pad)] as const);
  const line = coords.map(([x, y]) => `${x},${y}`).join(' ');
  const fill = `${pad},${height - pad} ${line} ${width - pad},${height - pad}`;
  return <div><svg role="img" aria-label={`${area ? 'Area' : 'Line'} chart: ${data.map((p) => `${p.label} ${p.value}`).join(', ')}`} viewBox={`0 0 ${width} ${height}`} className="h-44 w-full overflow-visible"><line x1={pad} y1={height - pad} x2={width - pad} y2={height - pad} stroke="currentColor" opacity=".18" />{area && <polygon points={fill} fill="var(--primary)" opacity=".14" />}<polyline points={line} fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />{coords.map(([x, y], index) => <circle key={`${x}-${index}`} cx={x} cy={y} r="3.5" fill="var(--primary)"><title>{`${data[index]?.label}: ${data[index]?.value}`}</title></circle>)}</svg><div className="flex justify-between gap-2 text-[10px] text-muted-foreground"><span>{data[0]?.label}</span><span>{data[Math.floor(data.length / 2)]?.label}</span><span>{data[data.length - 1]?.label}</span></div></div>;
}

function monthlyPoints(from: string, to: string, values: Array<{ month: string; count: number }>): Point[] {
  const start = new Date(`${from}T00:00:00Z`); const end = new Date(`${to}T00:00:00Z`);
  const counts = new Map(values.map((item) => [item.month, item.count])); const points: Point[] = [];
  for (const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1)); cursor <= end; cursor.setUTCMonth(cursor.getUTCMonth() + 1)) {
    const key = cursor.toISOString().slice(0, 7); points.push({ label: key, value: counts.get(key) ?? 0 });
  }
  return points;
}

function useWidget<T>(path: string, query: string, enabled = true) {
  const [state, setState] = useState<LoadState<T>>({ value: null, error: '', loading: enabled });
  useEffect(() => { let active = true; if (!enabled) { setState({ value: null, error: '', loading: false }); return () => { active = false; }; } setState((old) => ({ ...old, loading: true, error: '' })); void fetchReport<T>(path, query).then((value) => { if (active) setState({ value, error: '', loading: false }); }).catch((cause) => { if (active) setState({ value: null, error: cause instanceof Error ? cause.message : 'Unable to load report', loading: false }); }); return () => { active = false; }; }, [path, query, enabled]);
  return state;
}

function WidgetContent<T>({ state, children }: { state: LoadState<T>; children: (value: T) => React.ReactNode }) {
  if (state.loading) return <div aria-busy="true" className="h-48 animate-pulse rounded-lg bg-muted" />;
  if (state.error) return <div role="alert" className="flex h-48 items-center justify-center rounded-lg border border-border bg-muted/50 p-4 text-center text-sm text-foreground">Unable to load this report: {state.error}</div>;
  return state.value ? <>{children(state.value)}</> : <EmptyChart text="No data available." />;
}

export function DashboardAnalytics({ user }: { user: AuthUser | null }) {
  const isAdmin = user?.role === 'org_admin';
  const can = (permission: string) => isAdmin || Boolean(user?.permissions.includes(permission));
  const hasPlanModule = (module: string) => user?.planModules == null || user.planModules.includes(module);
  const now = new Date();
  const [period, setPeriod] = useState('quarter');
  const initialStart = new Date(Date.UTC(now.getUTCFullYear(), Math.floor(now.getUTCMonth() / 3) * 3, 1));
  const [from, setFrom] = useState(initialStart.toISOString().slice(0, 10)); const [to, setTo] = useState(now.toISOString().slice(0, 10));
  const [departmentId, setDepartmentId] = useState('');
  const [employmentType, setEmploymentType] = useState('');
  const [attendanceStatus, setAttendanceStatus] = useState('');
  const query = useMemo(() => new URLSearchParams({ from, to, ...(departmentId ? { departmentId } : {}) }).toString(), [from, to, departmentId]);
  const workforceQuery = useMemo(() => new URLSearchParams({ from, to, ...(departmentId ? { departmentId } : {}), ...(employmentType ? { employmentType } : {}) }).toString(), [from, to, departmentId, employmentType]);
  const attendanceQuery = useMemo(() => new URLSearchParams({ from, to, ...(departmentId ? { departmentId } : {}), ...(attendanceStatus ? { status: attendanceStatus } : {}) }).toString(), [from, to, departmentId, attendanceStatus]);
  const workforce = useWidget<Workforce>('/reports/workforce', workforceQuery, can('employees.view'));
  const departmentList = useWidget<Array<{ id: string; name: string }>>('/employees/departments', '', can('employees.view'));
  const attendance = useWidget<Attendance>('/reports/attendance', attendanceQuery, can('attendance.view'));
  const leave = useWidget<Leave>('/reports/leave', query, can('leave.view'));
  const recruitment = useWidget<Recruitment>('/reports/recruitment', query, can('recruitment.view.dashboard'));
  const documents = useWidget<Documents>('/reports/documents', query, can('documents.view') && hasPlanModule('documents'));
  const payroll = useWidget<Payroll>('/reports/payroll', query, can('payroll.view'));
  const todayAttendance = useWidget<AttendanceSummary>('/attendance/summary', '', can('attendance.view'));
  const pendingLeave = leave.value?.byStatus.find((item) => item.status === 'PENDING')?.count;
  const pendingDocs = documents.value?.completion.pending;
  const summary = todayAttendance.value;
  const rateDenominator = summary?.totalEmployees ?? 0;
  const attendanceRate = summary && rateDenominator > 0
    ? Math.round(((summary.present + summary.late + summary.halfDay + summary.earlyLeave) / rateDenominator) * 100)
    : undefined;
  const payrollStatus = payroll.value?.byStatus.map((item) => `${item.status.toLowerCase()}: ${item.count}`).join(' / ');
  const kpis: Array<{ label: string; value: number | string | undefined; detail: string; state: LoadState<unknown> }> = [
    ...(can('employees.view') ? [{ label: 'Total employees', value: workforce.value?.total, detail: 'Current organization headcount', state: workforce }] : []),
    ...(can('employees.view') ? [{ label: 'Active employees', value: workforce.value?.active, detail: 'Employment status active', state: workforce }] : []),
    ...(can('attendance.view') ? [
      { label: 'Present today', value: summary ? summary.present + summary.late : undefined, detail: `${summary?.late ?? 0} late arrivals`, state: todayAttendance },
      { label: 'Absent today', value: summary?.absent, detail: "From today's attendance summary", state: todayAttendance },
      { label: 'On leave today', value: summary?.onLeave, detail: 'Recorded on-leave attendance', state: todayAttendance },
      { label: 'Attendance rate', value: attendanceRate === undefined ? undefined : `${attendanceRate}%`, detail: 'Present, late, half day, and early leave', state: todayAttendance },
    ] : []),
    ...(can('leave.view') ? [{ label: 'Pending approvals', value: pendingLeave, detail: 'Leave requests awaiting review', state: leave }] : []),
    ...(can('documents.view') && hasPlanModule('documents') ? [{ label: 'Documents pending', value: pendingDocs, detail: `${documents.value?.completion.missing ?? 0} missing`, state: documents }] : []),
    ...(can('recruitment.view.dashboard') ? [{ label: 'Open positions', value: recruitment.value?.openJobs, detail: `${recruitment.value?.applicants ?? 0} applicants`, state: recruitment }] : []),
    ...(can('payroll.view') ? [{ label: 'Payroll records', value: payroll.value?.totals.processedRecords, detail: payrollStatus || 'Processed records in range', state: payroll }] : []),
  ];
  return <section className="space-y-5">
    <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-4"><label><span className="block text-xs font-medium text-muted-foreground">Period</span><select value={period} onChange={(event) => { const value = event.target.value; setPeriod(value); const date = new Date(); let dateFrom: Date; if (value === 'month') dateFrom = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1)); else if (value === 'quarter') dateFrom = new Date(Date.UTC(date.getUTCFullYear(), Math.floor(date.getUTCMonth() / 3) * 3, 1)); else if (value === 'year') dateFrom = new Date(Date.UTC(date.getUTCFullYear(), 0, 1)); else { dateFrom = new Date(date); dateFrom.setDate(dateFrom.getDate() - 30); } setFrom(dateFrom.toISOString().slice(0, 10)); setTo(date.toISOString().slice(0, 10)); }} className="mt-1 rounded-md border border-border bg-background px-2 py-2 text-sm"><option value="month">This month</option><option value="quarter">This quarter</option><option value="year">This year</option><option value="30days">Last 30 days</option><option value="custom">Custom range</option></select></label><div><label className="block text-xs font-medium text-muted-foreground" htmlFor="analytics-from">From</label><input id="analytics-from" type="date" value={from} max={to} onChange={(event) => { setPeriod('custom'); setFrom(event.target.value); }} className="mt-1 rounded-md border border-border bg-background px-2 py-1.5 text-sm" /></div><div><label className="block text-xs font-medium text-muted-foreground" htmlFor="analytics-to">To</label><input id="analytics-to" type="date" value={to} min={from} max={now.toISOString().slice(0, 10)} onChange={(event) => { setPeriod('custom'); setTo(event.target.value); }} className="mt-1 rounded-md border border-border bg-background px-2 py-2 text-sm" /></div><label className="min-w-48"><span className="block text-xs font-medium text-muted-foreground">Department</span><select value={departmentId} onChange={(event) => setDepartmentId(event.target.value)} className="mt-1 w-full rounded-md border border-border bg-background px-2 py-2 text-sm"><option value="">All departments</option>{(departmentList.value ?? []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label><span className="block text-xs font-medium text-muted-foreground">Employment category</span><select value={employmentType} onChange={(event) => setEmploymentType(event.target.value)} className="mt-1 rounded-md border border-border bg-background px-2 py-2 text-sm"><option value="">All categories</option><option value="FULL_TIME">Full time</option><option value="PART_TIME">Part time</option><option value="CONTRACT">Contract</option><option value="INTERN">Intern</option><option value="SEASONAL">Seasonal</option></select></label><label><span className="block text-xs font-medium text-muted-foreground">Attendance status</span><select value={attendanceStatus} onChange={(event) => setAttendanceStatus(event.target.value)} className="mt-1 rounded-md border border-border bg-background px-2 py-2 text-sm"><option value="">All statuses</option><option value="PRESENT">Present</option><option value="LATE">Late</option><option value="ABSENT">Absent</option><option value="ON_LEAVE">On leave</option><option value="HALF_DAY">Half day</option><option value="EARLY_LEAVE">Early leave</option></select></label><button type="button" onClick={() => { setPeriod('quarter'); setFrom(initialStart.toISOString().slice(0, 10)); setTo(now.toISOString().slice(0, 10)); setDepartmentId(''); setEmploymentType(''); setAttendanceStatus(''); }} className="rounded-md border border-border px-3 py-2 text-sm hover:bg-muted">Reset</button></div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{kpis.map(({ label, value, detail, state }) => <article key={label} className="min-h-32 rounded-xl border border-border bg-card p-4 shadow-sm"><div className="flex items-start justify-between gap-3"><div><p className="text-sm font-medium text-muted-foreground">{label}</p><p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">{state.loading ? <span aria-label="Loading" className="inline-block h-8 w-16 animate-pulse rounded bg-muted" /> : state.error ? <span className="text-sm font-medium text-muted-foreground">Unavailable</span> : value ?? 'No data'}</p></div><span className="grid h-9 w-9 place-items-center rounded-lg bg-muted text-sm font-semibold text-muted-foreground" aria-hidden="true">{label.slice(0, 1)}</span></div><p className="mt-3 text-xs text-muted-foreground">{state.error ? `Could not load: ${state.error}` : detail}</p></article>)}</div>
    <div className="grid gap-4 xl:grid-cols-2">
      {can('employees.view') && <Card title="Employees by department" subtitle="Distribution of employee profiles"><WidgetContent state={workforce}>{(data) => <PieChart points={data.byDepartment.map((item) => ({ label: item.name, value: item.count }))} />}</WidgetContent></Card>}
      {can('employees.view') && <Card title="Employment types" subtitle="Employee profile distribution"><WidgetContent state={workforce}>{(data) => <PieChart points={data.byEmploymentType.map((item) => ({ label: item.type.replaceAll('_', ' '), value: item.count }))} />}</WidgetContent></Card>}
      {can('employees.view') && <Card title="Department headcount" subtitle="Current employees by department"><WidgetContent state={workforce}>{(data) => <BarChart points={data.byDepartment.map((item) => ({ label: item.name, value: item.count }))} />}</WidgetContent></Card>}
      {can('employees.view') && <Card title="Employee growth" subtitle="Monthly hires in the selected period"><WidgetContent state={workforce}>{(data) => <TrendChart points={monthlyPoints(from, to, data.joinersByMonth)} />}</WidgetContent></Card>}
      {can('attendance.view') && <Card title="Attendance trend" subtitle="Daily attendance records in selected period"><WidgetContent state={attendance}>{(data) => <TrendChart area points={data.trend.map((item) => ({ label: item.date, value: item.count }))} />}</WidgetContent></Card>}
      {can('leave.view') && <Card title="Leave requests by type" subtitle="Requests in the selected period"><WidgetContent state={leave}>{(data) => <PieChart points={data.byType.map((item) => ({ label: item.type, value: item.count }))} />}</WidgetContent></Card>}
    </div>
    <div className="grid gap-4 xl:grid-cols-2">
      {can('employees.view') && <Card title="Recent employee activity" subtitle="New joiners recorded in the selected range"><WidgetContent state={workforce}>{(data) => data.recentJoiners.length ? <ul className="divide-y divide-border">{data.recentJoiners.map((employee) => <li key={employee.employeeId} className="flex items-center justify-between gap-3 py-3 text-sm"><div><p className="font-medium">{employee.user.firstName} {employee.user.lastName} <span className="text-xs text-muted-foreground">{employee.employeeId}</span></p><p className="text-xs text-muted-foreground">{employee.designation?.name ?? 'Role unassigned'} · {employee.department?.name ?? 'Unassigned'}</p></div><time className="shrink-0 text-xs text-muted-foreground">{new Date(employee.hireDate).toLocaleDateString()}</time></li>)}</ul> : <EmptyChart text="No employee joiners were recorded in this date range." />}</WidgetContent></Card>}
      {can('attendance.view') && <Card title="Recent attendance activity" subtitle="Organization records within the selected filters"><WidgetContent state={attendance}>{(data) => data.history.length ? <ul className="divide-y divide-border">{data.history.slice(0, 6).map((row, index) => <li key={`${row.employeeProfile.employeeId}-${row.date}-${index}`} className="flex items-center justify-between gap-3 py-3 text-sm"><div><p className="font-medium">{row.employeeProfile.user.firstName} {row.employeeProfile.user.lastName} <span className="text-xs text-muted-foreground">{row.employeeProfile.employeeId}</span></p><p className="text-xs text-muted-foreground">{row.status.replaceAll('_', ' ')}{row.checkInAt ? ` · in ${new Date(row.checkInAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}{row.checkOutAt ? ` · out ${new Date(row.checkOutAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}</p></div><time className="shrink-0 text-xs text-muted-foreground">{new Date(row.date).toLocaleDateString()}</time></li>)}</ul> : <EmptyChart text="No attendance activity was recorded in this date range." />}</WidgetContent></Card>}
      {can('leave.view') && <Card title="Recent leave requests" subtitle="Actual requests and approval status"><WidgetContent state={leave}>{(data) => data.recentApplications.length ? <ul className="divide-y divide-border">{data.recentApplications.map((item, index) => <li key={`${item.employeeProfile.employeeId}-${item.createdAt}-${index}`} className="flex items-center justify-between gap-3 py-3 text-sm"><div><p className="font-medium">{item.employeeProfile.user.firstName} {item.employeeProfile.user.lastName} · {item.leaveType.name}</p><p className="text-xs text-muted-foreground">{new Date(item.startDate).toLocaleDateString()} – {new Date(item.endDate).toLocaleDateString()} · {item.daysRequested} days</p></div><span className="rounded-full bg-muted px-2.5 py-1 text-xs">{item.status.toLowerCase()}</span></li>)}</ul> : <EmptyChart text="No leave requests were recorded in this date range." />}</WidgetContent></Card>}
      <Card title="Upcoming information" subtitle="Calendar and shift data availability"><div className="space-y-3 text-sm"><p className="rounded-lg border border-dashed border-border p-3 text-muted-foreground">Holiday calendar is unavailable: this project has no organization holiday records.</p><p className="rounded-lg border border-dashed border-border p-3 text-muted-foreground">Dated shift roster is unavailable: the current shift model stores recurring assignments without a dated schedule.</p><p className="rounded-lg border border-dashed border-border p-3 text-muted-foreground">HR announcements are unavailable: no announcement feed is configured.</p></div></Card>
    </div>
    <p className="text-xs text-muted-foreground">Metrics use organization-scoped report endpoints. Salary amounts are not shown on this overview.</p>
  </section>;
}
