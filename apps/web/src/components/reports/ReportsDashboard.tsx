'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw, Calendar, BarChart, Upload, X } from 'lucide-react';
import { apiFetch } from '@/lib/http';
import { PageHeader } from '@/components/ui/PageHeader';

type Row = Record<string, unknown>;
type ReportPayload = Record<string, unknown>;
type Role = 'platform_admin' | 'org_admin' | 'hr_manager' | 'employee';
type ImportRow = { row: number; email?: string; status: 'valid' | 'created' | 'duplicate' | 'failed'; reason?: string };
type ImportSummary = { total: number; valid: number; created: number; duplicate: number; failed: number; preview: boolean; results: ImportRow[] };
const LABELS: Record<string, string> = { overview: 'Overview', personal: 'My Reports', workforce: 'Workforce', attendance: 'Attendance', leave: 'Leave', payroll: 'Payroll', recruitment: 'Recruitment', documents: 'Documents', vendors: 'Vendors', platform: 'Platform' };
const STATUS_FILTERS: Record<string, string[]> = { workforce: ['ACTIVE', 'LEAVE_WITHOUT_PAY', 'TERMINATED', 'RESIGNED', 'RETIRED'], attendance: ['PRESENT', 'LATE', 'ABSENT', 'ON_LEAVE', 'HALF_DAY', 'EARLY_LEAVE'], leave: ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'], payroll: ['DRAFT', 'CALCULATED', 'REVIEWED', 'APPROVED', 'FINALIZED'], documents: ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'RESUBMISSION_REQUIRED'], vendors: ['ACTIVE', 'PENDING', 'ON_HOLD', 'INACTIVE'] };
const PATHS: Record<string, string> = { overview: '/reports/overview', personal: '/reports/personal', workforce: '/reports/workforce', attendance: '/reports/attendance', leave: '/reports/leave', payroll: '/reports/payroll', recruitment: '/reports/recruitment', documents: '/reports/documents', vendors: '/reports/vendors', platform: '/reports/platform' };
const text = (v: unknown): string => v == null ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v);
const arrayRows = (v: unknown): Row[] => Array.isArray(v) ? v.filter((r): r is Row => typeof r === 'object' && r !== null && !Array.isArray(r)) : [];
const number = (v: unknown): number => typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) || 0 : 0;

export default function ReportsDashboard() {
  const [role, setRole] = useState<Role | null>(null);
  const [planModules, setPlanModules] = useState<string[] | null>(null);
  const [active, setActive] = useState('overview');
  const [payload, setPayload] = useState<ReportPayload | null>(null);
  const [sections, setSections] = useState<string[]>([]);
  const [from, setFrom] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10));
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [organizationId, setOrganizationId] = useState('');
  const [organizationStatus, setOrganizationStatus] = useState('');
  const [planId, setPlanId] = useState('');
  const [reportStatus, setReportStatus] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [designationId, setDesignationId] = useState('');
  const [filterOptions, setFilterOptions] = useState<{ departments: Row[]; designations: Row[] }>({ departments: [], designations: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [permissions, setPermissions] = useState<string[]>([]);
  const [exportFormat, setExportFormat] = useState<'csv' | 'xlsx' | 'pdf'>('csv');
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const [importError, setImportError] = useState('');

  const query = useMemo(() => {
    const params = new URLSearchParams({ from, to });
    if (organizationId) params.set('organizationId', organizationId);
    if (organizationStatus) params.set('status', organizationStatus);
    if (planId) params.set('planId', planId);
    if (departmentId) params.set('departmentId', departmentId);
    if (designationId) params.set('designationId', designationId);
    if (reportStatus && (STATUS_FILTERS[active] ?? []).includes(reportStatus)) params.set('status', reportStatus);
    return `?${params.toString()}`;
  }, [active, departmentId, designationId, from, organizationId, organizationStatus, planId, reportStatus, to]);
  const load = useCallback(async (nextRole?: Role, section?: string) => {
    setLoading(true); setError('');
    try {
      let activeRole = nextRole ?? role;
      let activeModules = planModules;
      if (!activeRole) {
        const meRes = await apiFetch('/auth/me');
        if (!meRes.ok) throw new Error('Unable to load your account permissions.');
        const me = await meRes.json() as { role?: Role; planModules?: string[] | null; permissions?: string[] };
        activeRole = me.role ?? null;
        activeModules = Array.isArray(me.planModules) ? me.planModules : null;
        setPlanModules(activeModules);
        setPermissions(Array.isArray(me.permissions) ? me.permissions : []);
        if (!activeRole || !['platform_admin', 'org_admin', 'hr_manager', 'employee'].includes(activeRole)) throw new Error('Your account does not have access to Reports.');
        setRole(activeRole);
      }
      let desired = section ?? (role ? active : activeRole === 'platform_admin' ? 'platform' : activeRole === 'employee' ? 'personal' : 'overview');
      if (desired === 'overview' && activeModules !== null && !activeModules.includes('advanced-analytics')) desired = 'attendance';
      const res = await apiFetch(`${PATHS[desired]}${query}`);
      if (!res.ok) {
        const body = await res.json().catch(() => null) as { message?: string } | null;
        throw new Error(body?.message ?? `Reports request failed (${res.status}).`);
      }
      const data = await res.json() as ReportPayload;
      setPayload(data);
      if (desired === 'overview') {
        setSections(['overview', ...Object.keys((data.sections as ReportPayload | undefined) ?? {})]);
        const workforce = (data.sections as ReportPayload | undefined)?.workforce as Row | undefined;
        setFilterOptions({ departments: arrayRows(workforce?.byDepartment).filter((row) => row.departmentId), designations: arrayRows(workforce?.byDesignation).filter((row) => row.designationId) });
      }
      else if (activeModules !== null && !activeModules.includes('advanced-analytics')) setSections(['attendance', 'leave', 'payroll', 'recruitment']);
      else if (desired === 'personal' || desired === 'platform') setSections([desired]);
      setActive(desired);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load report data.');
    } finally { setLoading(false); }
  }, [query, role, active, planModules]);

  useEffect(() => { void load(); }, [load]);

  const selectSection = (section: string) => {
    void load(role ?? undefined, section);
  };

  const exportReport = async () => {
    const section = role === 'employee' ? 'personal' : role === 'platform_admin' ? 'platform' : active;
    try {
      const res = await apiFetch(`/reports/export?section=${encodeURIComponent(section)}&format=${exportFormat}&${query.slice(1)}`);
      if (!res.ok) {
        const body = await res.json().catch(() => null) as { message?: string | string[]; error?: string } | null;
        const message = body?.message ?? body?.error;
        throw new Error(Array.isArray(message) ? message.join(', ') : message ?? `Report export failed (${res.status}).`);
      }
      const blob = await res.blob(); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `${section}-report-${to.slice(0, 7)}.${exportFormat}`; link.click(); URL.revokeObjectURL(url);
    } catch (err) { setError(err instanceof Error ? err.message : 'Export failed.'); }
  };

  const downloadTemplate = async (format: 'csv' | 'xlsx') => {
    setImportBusy(true); setImportError('');
    try {
      const response = await apiFetch(`/reports/import/employees/template?format=${format}`);
      if (!response.ok) throw new Error(await response.text().catch(() => '') || `Template download failed (${response.status}).`);
      const url = URL.createObjectURL(await response.blob()); const anchor = document.createElement('a'); anchor.href = url; anchor.download = `employee-import-template.${format}`; anchor.click(); URL.revokeObjectURL(url);
    } catch (cause) { setImportError(cause instanceof Error ? cause.message : 'Template download failed.'); }
    finally { setImportBusy(false); }
  };

  const sendImportFile = async (endpoint: 'preview' | 'execute') => {
    if (!importFile) { setImportError('Choose a CSV or XLSX file first.'); return; }
    const form = new FormData(); form.append('file', importFile);
    setImportBusy(true); setImportError('');
    try {
      const response = await apiFetch(`/reports/import/employees/${endpoint}`, { method: 'POST', body: form });
      const body = await response.json().catch(() => null) as ImportSummary | { message?: string | string[] } | null;
      if (!response.ok) { const message = body && 'message' in body ? body.message : undefined; throw new Error(Array.isArray(message) ? message.join(', ') : message ?? `Import request failed (${response.status}).`); }
      setImportSummary(body as ImportSummary);
    } catch (cause) { setImportError(cause instanceof Error ? cause.message : 'Import request failed.'); }
    finally { setImportBusy(false); }
  };

  const downloadImportErrors = () => {
    const failed = importSummary?.results.filter((row) => row.status === 'failed' || row.status === 'duplicate') ?? [];
    const escape = (value: unknown) => { const valueText = String(value ?? ''); const safe = /^\s*[=+\-@]/.test(valueText) ? `'${valueText}` : valueText; return `"${safe.replace(/"/g, '""')}"`; };
    const csv = [['Row', 'Work email', 'Status', 'Reason'], ...failed.map((row) => [String(row.row), row.email ?? '', row.status, row.reason ?? ''])].map((row) => row.map(escape).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'employee-import-errors.csv'; anchor.click(); URL.revokeObjectURL(url);
  };

  const title = role === 'employee' ? 'Your personal attendance, leave, documents and permitted payroll summaries.' : role === 'platform_admin' ? 'Platform-wide organization and subscription analytics.' : 'Organization analytics filtered by your role permissions.';
  const kpis = useMemo(() => {
    if (!payload) return [] as Array<[string, unknown]>;
    const totals = payload.totals && typeof payload.totals === 'object' ? payload.totals as Row : {};
    const attendance = payload.attendance && typeof payload.attendance === 'object' ? payload.attendance as Row : {};
    if (role === 'employee') return [['Attendance days', attendance.total], ['Attendance rate', `${attendance.percent ?? 0}%`], ['Leave requests', arrayRows((payload.leave as Row | undefined)?.byStatus).reduce((n, r) => n + number(r.count), 0)], ['Document completion', (payload.documents as Row | undefined)?.hasRequirements ? `${(payload.documents as Row | undefined)?.percent ?? 0}%` : 'Setup needed']] as Array<[string, unknown]>;
    if (role === 'platform_admin') return [['Organizations', totals.organizations], ['Registered users', totals.registeredUsers], ['Employees', totals.employees], ['Subscription plans', arrayRows(payload.subscriptionsByPlan).length]] as Array<[string, unknown]>;
    const sectionsData = payload.sections && typeof payload.sections === 'object' ? payload.sections as Row : {};
    const selected = (active === 'overview' ? {} : payload) as Row;
    const wf = (active === 'overview' ? sectionsData.workforce : selected) as Row | undefined ?? {};
    const att = (active === 'overview' ? sectionsData.attendance : selected) as Row | undefined ?? {};
    const le = (active === 'overview' ? sectionsData.leave : selected) as Row | undefined ?? {};
    if (active === 'attendance') return [['Records', att.totalRecords], ['Present', att.present], ['Absent', att.absent], ['Attendance rate', `${att.attendancePercent ?? 0}%`]] as Array<[string, unknown]>;
    if (active === 'leave') return [['Requests', le.total], ['Approved', arrayRows(le.byStatus).find((r) => r.status === 'APPROVED')?.count ?? 0], ['Pending', arrayRows(le.byStatus).find((r) => r.status === 'PENDING')?.count ?? 0], ['Available leave days', (le.balanceSummary as Row | undefined)?.availableDays]] as Array<[string, unknown]>;
    if (active === 'workforce') return [['Employees', wf.total], ['Active', wf.active], ['New joiners', wf.joiners], ['Exits', wf.exits]] as Array<[string, unknown]>;
    if (active === 'payroll') return [['Processed records', (selected.totals as Row | undefined)?.processedRecords], ['Gross earnings', (selected.totals as Row | undefined)?.grossEarnings], ['Deductions', (selected.totals as Row | undefined)?.deductions], ['Net pay', (selected.totals as Row | undefined)?.netPay]] as Array<[string, unknown]>;
    if (active === 'recruitment') return [['Open positions', selected.openJobs], ['Closed positions', selected.closedJobs], ['Applicants', selected.applicants], ['Interviews', selected.interviews]] as Array<[string, unknown]>;
    if (active === 'documents') { const completion = selected.completion as Row | undefined; return [['Required documents', completion?.required], ['Approved', completion?.approved], ['Pending', completion?.pending], ['Completion', completion?.hasRequirements ? `${completion.percent ?? 0}%` : 'Setup needed']] as Array<[string, unknown]>; }
    if (active === 'vendors') return [['Total vendors', selected.total], ['Active', arrayRows(selected.byStatus).find((r) => r.status === 'ACTIVE')?.count ?? 0], ['Pending', arrayRows(selected.byStatus).find((r) => r.status === 'PENDING')?.count ?? 0], ['Categories', arrayRows(selected.byCategory).length]] as Array<[string, unknown]>;
    return [['Employees', wf.total], ['Active employees', wf.active], ['Attendance rate', `${att.attendancePercent ?? 0}%`], ['Leave requests', le.total]] as Array<[string, unknown]>;
  }, [active, payload, role]);

  const chartRows = useMemo(() => {
    if (!payload) return [] as Row[];
    const candidates = ['employeeDistribution', 'organizationGrowth', 'organizationsByStatus', 'byDepartment', 'byDesignation', 'byEmploymentType', 'joinersByMonth', 'byStatus', 'trend', 'byType', 'applicationsByStage', 'byCategory', 'currentVersionsByStatus'];
    for (const key of candidates) { const rows = arrayRows(payload[key]); if (rows.length) return rows.slice(0, 14); }
    const sectionsData = payload.sections && typeof payload.sections === 'object' ? payload.sections as Row : {};
    for (const section of Object.values(sectionsData)) if (section && typeof section === 'object') for (const key of candidates) { const rows = arrayRows((section as Row)[key]); if (rows.length) return rows.slice(0, 14); }
    for (const value of Object.values(payload)) if (value && typeof value === 'object' && !Array.isArray(value)) for (const key of candidates) { const rows = arrayRows((value as Row)[key]); if (rows.length) return rows.slice(0, 14); }
    return [];
  }, [payload]);
  const chartMaximum = Math.max(1, ...chartRows.map((row) => number(row.count)));
  const temporalRows = useMemo(() => {
    if (!payload) return [] as Row[];
    const keys = ['trend', 'organizationGrowth', 'joinersByMonth', 'byMonth'];
    for (const key of keys) { const rows = arrayRows(payload[key]); if (rows.length > 1) return rows.slice(-30); }
    for (const value of Object.values(payload)) if (value && typeof value === 'object' && !Array.isArray(value)) for (const key of keys) { const rows = arrayRows((value as Row)[key]); if (rows.length > 1) return rows.slice(-30); }
    return [];
  }, [payload]);
  const temporalPoints = temporalRows.map((row, index) => {
    const value = number(row.count);
    const max = Math.max(1, ...temporalRows.map((entry) => number(entry.count)));
    const x = temporalRows.length === 1 ? 50 : (index / (temporalRows.length - 1)) * 100;
    return `${x},${92 - (value / max) * 82}`;
  }).join(' ');
  const detailArrays = useMemo(() => payload ? Object.entries(payload).flatMap(([key, value]) => {
    if (arrayRows(value).length) return [[key, arrayRows(value)] as const];
    if (value && typeof value === 'object' && !Array.isArray(value)) return Object.entries(value as Row).flatMap(([childKey, child]) => arrayRows(child).length ? [[`${key}.${childKey}`, arrayRows(child)] as const] : []);
    return [];
  }) : [], [payload]);

  return <div className="space-y-6">
    <PageHeader title="Reports" description={title} />
    <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-xs font-medium text-slate-600"><span>From</span><input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900" /></label>
        <label className="grid gap-1 text-xs font-medium text-slate-600"><span>To</span><input type="date" value={to} min={from} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setTo(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900" /></label>
        {role === 'platform_admin' && <>
          <label className="grid gap-1 text-xs font-medium text-slate-600"><span>Organization</span><select value={organizationId} onChange={(e) => setOrganizationId(e.target.value)} className="min-w-40 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"><option value="">All organizations</option>{arrayRows(payload?.organizationsForFilter).map((row) => <option key={text(row.id)} value={text(row.id)}>{text(row.name)}</option>)}</select></label>
          <label className="grid gap-1 text-xs font-medium text-slate-600"><span>Organization status</span><select value={organizationStatus} onChange={(e) => setOrganizationStatus(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"><option value="">All statuses</option><option value="ACTIVE">Active</option><option value="SUSPENDED">Suspended</option><option value="CLOSED">Closed</option></select></label>
          <label className="grid gap-1 text-xs font-medium text-slate-600"><span>Subscription plan</span><select value={planId} onChange={(e) => setPlanId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"><option value="">All plans</option>{arrayRows(payload?.subscriptionsByPlan).map((row) => <option key={text(row.planId)} value={text(row.planId)}>{text(row.plan)}</option>)}</select></label>
        </>}
        {role !== 'platform_admin' && role !== 'employee' && <>
          <label className="grid gap-1 text-xs font-medium text-slate-600"><span>Department</span><select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className="min-w-36 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"><option value="">All departments</option>{filterOptions.departments.map((row) => <option key={text(row.departmentId)} value={text(row.departmentId)}>{text(row.name)}</option>)}</select></label>
          <label className="grid gap-1 text-xs font-medium text-slate-600"><span>Designation</span><select value={designationId} onChange={(e) => setDesignationId(e.target.value)} className="min-w-36 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"><option value="">All designations</option>{filterOptions.designations.map((row) => <option key={text(row.designationId)} value={text(row.designationId)}>{text(row.name)}</option>)}</select></label>
        </>}
        {role !== 'platform_admin' && role !== 'employee' && STATUS_FILTERS[active]?.length ? <label className="grid gap-1 text-xs font-medium text-slate-600"><span>Status</span><select value={reportStatus} onChange={(e) => setReportStatus(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"><option value="">All statuses</option>{STATUS_FILTERS[active].map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}</select></label> : null}
        <button onClick={() => void load(role ?? undefined, active)} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50" disabled={loading}><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Refresh</button>
      </div>
      <div className="flex items-center gap-2">
        {role !== 'employee' && permissions.includes('employees.create') && <button type="button" onClick={() => { setImportOpen(true); setImportError(''); setImportSummary(null); }} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700"><Upload className="h-4 w-4" />Import employees</button>}
        <select aria-label="Export format" value={exportFormat} onChange={(event) => setExportFormat(event.target.value as 'csv' | 'xlsx' | 'pdf')} className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm text-slate-700">
          <option value="csv">CSV</option><option value="xlsx">Excel</option><option value="pdf">PDF</option>
        </select>
        <button onClick={() => void exportReport()} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"><Download className="h-4 w-4" />Export</button>
      </div>
    </div>

    {sections.length > 1 && <div className="flex gap-2 overflow-x-auto border-b border-slate-200 pb-1">{sections.map((section) => <button key={section} onClick={() => selectSection(section)} className={`whitespace-nowrap rounded-t-lg px-4 py-2 text-sm font-medium ${active === section ? 'border-b-2 border-indigo-600 text-indigo-700' : 'text-slate-600 hover:bg-slate-50'}`}>{LABELS[section] ?? section}</button>)}</div>}
    {importOpen && <div role="dialog" aria-modal="true" aria-labelledby="employee-import-title" className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4">
      <section className="max-h-[90vh] w-full max-w-3xl space-y-4 overflow-y-auto rounded-xl bg-white p-5 shadow-xl">
        <header className="flex items-center justify-between"><h2 id="employee-import-title" className="text-lg font-semibold text-slate-900">Import employees</h2><button type="button" aria-label="Close import dialog" onClick={() => { if (!importBusy) setImportOpen(false); }} disabled={importBusy} className="rounded p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button></header>
        <p className="text-sm text-slate-600">Download a template, fill in employee details, preview validation, then confirm. Imports are limited to 1,000 rows and 5 MB. Required columns: firstName, lastName, workEmail, hireDate (YYYY-MM-DD), and employmentType (FULL_TIME, PART_TIME, CONTRACT, INTERN, or SEASONAL).</p>
        <div className="flex flex-wrap gap-2"><button type="button" disabled={importBusy} onClick={() => void downloadTemplate('csv')} className="rounded border px-3 py-2 text-sm">CSV template</button><button type="button" disabled={importBusy} onClick={() => void downloadTemplate('xlsx')} className="rounded border px-3 py-2 text-sm">Excel template</button></div>
        <input type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" disabled={importBusy} onChange={(event) => { setImportFile(event.target.files?.[0] ?? null); setImportSummary(null); setImportError(''); }} className="block w-full rounded border p-2 text-sm" />
        {importFile && <p className="text-sm text-slate-600">Selected: {importFile.name}</p>}
        {importBusy && <div role="status" className="h-2 animate-pulse rounded bg-indigo-200"><div className="h-2 w-2/3 rounded bg-indigo-600" /></div>}
        {importError && <p role="alert" className="rounded bg-rose-50 p-3 text-sm text-rose-700">{importError}</p>}
        {importSummary && <div className="space-y-3">
          <p role="status" className="text-sm font-medium text-slate-800">{importSummary.preview ? `Preview: ${importSummary.valid} valid, ${importSummary.duplicate} duplicate, ${importSummary.failed} invalid.` : `Import finished: ${importSummary.created} created, ${importSummary.duplicate} skipped as duplicates, ${importSummary.failed} failed.`}</p>
          <div className="max-h-64 overflow-auto rounded border"><table className="min-w-full text-left text-sm"><thead className="sticky top-0 bg-slate-100"><tr><th className="p-2">Row</th><th className="p-2">Work email</th><th className="p-2">Result</th><th className="p-2">Details</th></tr></thead><tbody>{importSummary.results.map((row) => <tr key={row.row} className="border-t"><td className="p-2">{row.row}</td><td className="p-2">{row.email ?? '?'}</td><td className="p-2">{row.status}</td><td className="p-2">{row.reason ?? ''}</td></tr>)}</tbody></table></div>
          {(importSummary.failed > 0 || importSummary.duplicate > 0) && <button type="button" onClick={downloadImportErrors} className="rounded border px-3 py-2 text-sm">Download failed/duplicate rows</button>}
        </div>}
        <footer className="flex flex-wrap justify-end gap-2 border-t pt-3"><button type="button" disabled={importBusy} onClick={() => { setImportOpen(false); setImportFile(null); setImportSummary(null); }} className="rounded border px-3 py-2 text-sm">Close</button><button type="button" disabled={importBusy || !importFile} onClick={() => void sendImportFile('preview')} className="rounded border px-3 py-2 text-sm">Preview</button>{importSummary?.preview && importSummary.valid > 0 && <button type="button" disabled={importBusy} onClick={() => void sendImportFile('execute')} className="rounded bg-indigo-600 px-3 py-2 text-sm font-medium text-white">Confirm import</button>}</footer>
      </section>
    </div>}
    {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}<button onClick={() => void load(role ?? undefined, active)} className="font-semibold underline">Retry</button></div>}
    {loading && <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[1,2,3,4].map((i) => <div key={i} className="h-28 animate-pulse rounded-xl bg-slate-200" />)}</div>}
    {!loading && payload && <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{kpis.map(([label, value]) => <div key={label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-2xl font-semibold text-slate-900">{text(value)}</p></div>)}</div>
      {chartRows.length > 0 && <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-4 flex items-center gap-2"><BarChart className="h-5 w-5 text-indigo-600"/><h2 className="font-semibold text-slate-900">Report distribution</h2></div><div className="space-y-3">{chartRows.map((row, index) => { const label = text(row.name ?? row.month ?? row.date ?? row.status ?? row.type ?? row.category ?? `Item ${index + 1}`); const value = number(row.count); return <div key={`${label}-${index}`} className="grid grid-cols-[minmax(6rem,12rem)_1fr_3rem] items-center gap-3 text-sm"><span className="truncate text-slate-600">{label}</span><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-500" style={{ width: `${Math.max(value ? 3 : 0, (value / chartMaximum) * 100)}%` }} /></div><span className="text-right font-medium text-slate-800">{value}</span></div>; })}</div></section>}
      {temporalRows.length > 1 && <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="mb-4 font-semibold text-slate-900">Trend over time</h2><svg role="img" aria-label="Report trend over time" viewBox="0 0 100 100" preserveAspectRatio="none" className="h-48 w-full overflow-visible"><polyline points={temporalPoints} fill="none" stroke="#6366f1" strokeWidth="1.5" vectorEffect="non-scaling-stroke"/><line x1="0" y1="94" x2="100" y2="94" stroke="#cbd5e1" strokeWidth="0.5" vectorEffect="non-scaling-stroke"/></svg><div className="flex justify-between text-xs text-slate-500"><span>{text(temporalRows[0]?.date ?? temporalRows[0]?.month)}</span><span>{text(temporalRows[temporalRows.length - 1]?.date ?? temporalRows[temporalRows.length - 1]?.month)}</span></div></section>}
      {(active === 'overview' ? [] : detailArrays).map(([key, rows]) => { const displayRows = rows.slice(0, 100); const columns = [...new Set(displayRows.flatMap((row) => Object.keys(row)))].slice(0, 8); return <section key={key} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"><div className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold capitalize text-slate-900">{LABELS[key] ?? key.replace(/([A-Z])/g, ' $1')}</h2></div>{displayRows.length ? <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{columns.map((column) => <th key={column} className="px-5 py-3">{column.replace(/([A-Z])/g, ' $1')}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{displayRows.map((row, i) => <tr key={i}>{columns.map((column) => <td key={column} className="max-w-xs truncate px-5 py-3 text-slate-700">{text(row[column])}</td>)}</tr>)}</tbody></table></div> : <p className="px-5 py-8 text-center text-sm text-slate-500">No records in this date range.</p>}</section>; })}
      {detailArrays.length === 0 && chartRows.length === 0 && <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-slate-500"><Calendar className="mx-auto mb-3 h-8 w-8 text-slate-400"/><p className="font-medium">No report data for this period</p><p className="mt-1 text-sm">Try another date range or check back when this module has records.</p></div>}
    </>}
  </div>;
}
