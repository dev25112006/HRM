'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/http';
import { readApi } from './document-api';

type Report = {
  totalEmployees: number; fullyCompletedProfiles: number; incompleteProfiles: number; pendingVerification: number; rejectedDocuments: number; missingMandatoryDocuments: number; truncated: boolean;
  departmentWise: Array<{ group: string; employees: number; averageCompletion: number; incomplete: number }>;
  designationWise: Array<{ group: string; employees: number; averageCompletion: number; incomplete: number }>;
  employees: Array<{ employee: { id: string; employeeId: string; name: string; email: string; department: string | null; designation: string | null }; hasRequirements: boolean; overallPercent: number; missingMandatoryCount: number; pendingVerificationCount: number; rejectedCount: number }>;
};

export default function DocumentReports() {
  const [report, setReport] = useState<Report | null>(null); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [search, setSearch] = useState('');
  const load = useCallback(async () => { setLoading(true); setError(''); try { setReport(await readApi<Report>(await apiFetch('/documents/reports'))); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load document reports.'); } finally { setLoading(false); } }, []);
  useEffect(() => { void load(); }, [load]);
  const exportCsv = () => {
    if (!report) return;
    const rows = [['Employee ID', 'Employee', 'Email', 'Department', 'Designation', 'Completion %', 'Missing required', 'Pending review', 'Rejected'], ...visible.map(({ employee, overallPercent, missingMandatoryCount, pendingVerificationCount, rejectedCount }) => [employee.employeeId, employee.name, employee.email, employee.department ?? '', employee.designation ?? '', String(overallPercent), String(missingMandatoryCount), String(pendingVerificationCount), String(rejectedCount)])];
    const cell = (value: string) => `"${(/^[\s]*[=+\-@]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;
    const blob = new Blob([rows.map((row) => row.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'employee-document-completion.csv'; link.click(); URL.revokeObjectURL(url);
  };
  const visible = report?.employees.filter((row) => `${row.employee.name} ${row.employee.employeeId} ${row.employee.email} ${row.employee.department ?? ''} ${row.employee.designation ?? ''}`.toLowerCase().includes(search.toLowerCase())) ?? [];
  if (loading && !report) return <div className="h-80 animate-pulse rounded-2xl bg-muted" />;
  return <div className="space-y-6"><header><h2 className="text-xl font-bold">Document Reports</h2><p className="mt-1 text-sm text-muted-foreground">Profile completion and verification activity from your organization’s current records.</p></header>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/30 dark:text-red-200">{error} <button onClick={() => void load()} className="ml-2 underline">Retry</button></p>}
    {report && <>
      {report.truncated && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">The report is limited to the first 2,000 employees. Contact your administrator for a larger export.</p>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{[['Total employees', report.totalEmployees], ['Complete profiles', report.fullyCompletedProfiles], ['Incomplete profiles', report.incompleteProfiles], ['Pending verification', report.pendingVerification], ['Rejected documents', report.rejectedDocuments], ['Missing required items', report.missingMandatoryDocuments]].map(([title, value]) => <article key={title} className="rounded-2xl border border-border bg-card p-5"><p className="text-sm text-muted-foreground">{title}</p><p className="mt-2 text-3xl font-bold">{value}</p></article>)}</div>
      {report.employees.some((item) => !item.hasRequirements) && <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Some employees have no applicable mandatory documents yet. Configure requirements in the Requirements section before interpreting their completion.</p>}
      <div className="grid gap-5 xl:grid-cols-2"><GroupTable title="Department completion" rows={report.departmentWise} /><GroupTable title="Designation completion" rows={report.designationWise} /></div>
      <section className="overflow-hidden rounded-2xl border border-border bg-card"><div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="font-semibold">Employee completion</h2><p className="mt-1 text-xs text-muted-foreground">{visible.length} employees shown</p></div><div className="flex gap-2"><input aria-label="Search report employees" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search employee" className="h-10 rounded-lg border border-border bg-background px-3 text-sm" /><button onClick={exportCsv} className="h-10 rounded-lg border border-border px-3 text-sm font-medium">Export CSV</button></div></div>
        <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="bg-muted/60 text-xs uppercase text-muted-foreground"><tr>{['Employee', 'Department', 'Designation', 'Completion', 'Missing', 'Pending', 'Rejected'].map((name) => <th key={name} className="px-4 py-3">{name}</th>)}</tr></thead><tbody className="divide-y divide-border">{visible.map((row) => <tr key={row.employee.id}><td className="px-4 py-3"><p className="font-medium">{row.employee.name}</p><p className="text-xs text-muted-foreground">{row.employee.employeeId} · {row.employee.email}</p></td><td className="px-4 py-3">{row.employee.department ?? 'Unassigned'}</td><td className="px-4 py-3">{row.employee.designation ?? '—'}</td><td className="px-4 py-3">{row.hasRequirements ? `${row.overallPercent}%` : 'Setup needed'}</td><td className="px-4 py-3">{row.missingMandatoryCount}</td><td className="px-4 py-3">{row.pendingVerificationCount}</td><td className="px-4 py-3">{row.rejectedCount}</td></tr>)}</tbody></table></div>
        {visible.length === 0 && <p className="p-8 text-center text-sm text-muted-foreground">No employees match your search.</p>}
      </section>
    </>}
  </div>;
}

function GroupTable({ title, rows }: { title: string; rows: Report['departmentWise'] }) { return <section className="rounded-2xl border border-border bg-card p-5"><h2 className="font-semibold">{title}</h2>{rows.length ? <div className="mt-3 divide-y divide-border">{rows.map((row) => <div key={row.group} className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-3 py-2 text-sm"><span>{row.group}<span className="ml-2 text-xs text-muted-foreground">{row.employees} employees</span></span><span>{row.averageCompletion}% avg.</span><span className="text-muted-foreground">{row.incomplete} incomplete</span></div>)}</div> : <p className="mt-3 text-sm text-muted-foreground">No employee records available.</p>}</section>; }
