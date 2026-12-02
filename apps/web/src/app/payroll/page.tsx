'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/http';
import { fetchMe } from '@/lib/auth';

interface Employee { id: string; employeeId: string; user: { firstName: string; lastName: string }; }
interface Component { id: string; code: string; name: string; type: string; calculation: string; }
interface Structure { id: string; name: string; currency: string; monthlyBaseSalary: string; components: Array<{ salaryComponent: Component; amount: string }>; }
interface Assignment {
  id: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  employeeProfile: { employeeId: string; user: { firstName: string; lastName: string }; };
  salaryStructure: { name: string; currency: string; };
}
interface Period { id: string; startDate: string; endDate: string; status: string; _count: { records: number }; }
interface PayrollRecord {
  id: string;
  currency: string;
  grossEarnings: string;
  totalDeductions: string;
  netPay: string;
  basePay?: string;
  monthlyBaseSalary?: string;
  payslipDetailLevel?: 'STANDARD' | 'DETAILED';
  calculationDetails?: { components?: Array<{ code: string; type: string; amount: string }> };
  unpaidDays: string;
  employeeProfile?: { employeeId: string; user: { firstName: string; lastName: string; email?: string } };
  payrollPeriod: { startDate: string; endDate: string; status: string };
}
interface Dashboard {
  activeSalaryAssignments: number;
  periods: Record<string, number>;
  latestPeriod: { id: string; startDate: string; endDate: string; status: string } | null;
}

function messageFrom(body: unknown, fallback: string) {
  if (typeof body === 'object' && body !== null && 'message' in body) {
    const message = (body as { message?: unknown }).message;
    if (typeof message === 'string') return message;
    if (Array.isArray(message)) return message.join(', ');
  }
  return fallback;
}

async function jsonRequest(path: string, method = 'GET', data?: unknown) {
  const response = await apiFetch(path, {
    method,
    ...(data === undefined ? {} : {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  });
  const body: unknown = await response.json();
  if (!response.ok) throw new Error(messageFrom(body, `Request failed (${response.status})`));
  return body;
}

export default function PayrollPage() {
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [periods, setPeriods] = useState<Period[]>([]);
  const [structures, setStructures] = useState<Structure[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [components, setComponents] = useState<Component[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [ownRecords, setOwnRecords] = useState<PayrollRecord[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState('');
  const [periodRecords, setPeriodRecords] = useState<PayrollRecord[]>([]);
  const [accessMode, setAccessMode] = useState<'loading' | 'manager' | 'employee' | 'denied'>('loading');
  const [permissions, setPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [structureName, setStructureName] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [monthlyBaseSalary, setMonthlyBaseSalary] = useState('');
  const [componentName, setComponentName] = useState('');
  const [componentCode, setComponentCode] = useState('');
  const [componentType, setComponentType] = useState<'EARNING' | 'DEDUCTION'>('EARNING');
  const [componentCalculation, setComponentCalculation] = useState<'FIXED' | 'PERCENT_OF_BASE'>('FIXED');
  const [componentAmount, setComponentAmount] = useState('');
  const [assignmentEmployeeId, setAssignmentEmployeeId] = useState('');
  const [assignmentStructureId, setAssignmentStructureId] = useState('');
  const [assignmentStart, setAssignmentStart] = useState('');
  const [periodMonth, setPeriodMonth] = useState('');
  const [attachStructureId, setAttachStructureId] = useState('');
  const [attachComponentId, setAttachComponentId] = useState('');
  const [attachAmount, setAttachAmount] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const currentUser = await fetchMe();
      setPermissions(currentUser.permissions);
      if (!currentUser.permissions.includes('payroll.view')) {
        const selfResponse = await apiFetch('/payroll/my/records');
        const selfBody: unknown = await selfResponse.json();
        if (!selfResponse.ok) {
          setAccessMode('denied');
          throw new Error(messageFrom(selfBody, `Access denied (${selfResponse.status})`));
        }
        setOwnRecords(selfBody as PayrollRecord[]);
        setAccessMode('employee');
        return;
      }
      const dashboardResponse = await apiFetch('/payroll/dashboard');
      const dashboardBody: unknown = await dashboardResponse.json();
      if (!dashboardResponse.ok) {
        throw new Error(messageFrom(dashboardBody, `Request failed (${dashboardResponse.status})`));
      }
      const [periodBody, structureBody, componentBody, assignmentBody, employeeBody] = await Promise.all([
        jsonRequest('/payroll/periods'),
        jsonRequest('/payroll/salary-structures'),
        jsonRequest('/payroll/salary-components'),
        jsonRequest('/payroll/salary-assignments'),
        currentUser.permissions.includes('payroll.manage.salary')
          ? jsonRequest('/employees?page=1&pageSize=100')
          : Promise.resolve({ data: [] }),
      ]);
      setDashboard(dashboardBody as Dashboard);
      setPeriods(periodBody as Period[]);
      setStructures(structureBody as Structure[]);
      setComponents(componentBody as Component[]);
      setEmployees((employeeBody as { data: Employee[] }).data);
      setAssignments(assignmentBody as Assignment[]);
      setAccessMode('manager');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load payroll data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function submitRequest(path: string, method: string, data: unknown, success: () => void) {
    setBusy(true);
    setError('');
    try {
      await jsonRequest(path, method, data);
      success();
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Payroll request failed.');
    } finally {
      setBusy(false);
    }
  }

  async function createStructure(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submitRequest('/payroll/salary-structures', 'POST', { name: structureName, currency, monthlyBaseSalary }, () => {
      setStructureName('');
      setMonthlyBaseSalary('');
    });
  }

  async function createComponent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submitRequest('/payroll/salary-components', 'POST', {
      code: componentCode,
      name: componentName,
      type: componentType,
      calculation: componentCalculation,
      defaultAmount: componentAmount,
    }, () => {
      setComponentCode('');
      setComponentName('');
      setComponentAmount('');
    });
  }

  async function attachComponent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submitRequest(`/payroll/salary-structures/${attachStructureId}/components`, 'POST', {
      salaryComponentId: attachComponentId,
      amount: attachAmount,
    }, () => setAttachAmount(''));
  }

  async function assignStructure(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submitRequest('/payroll/salary-assignments', 'POST', {
      employeeProfileId: assignmentEmployeeId,
      salaryStructureId: assignmentStructureId,
      effectiveFrom: new Date(`${assignmentStart}T00:00:00`).toISOString(),
    }, () => {
      setAssignmentEmployeeId('');
      setAssignmentStructureId('');
      setAssignmentStart('');
    });
  }

  async function createPeriod(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const [yearText, monthText] = periodMonth.split('-');
    const year = Number(yearText);
    const month = Number(monthText);
    const startDate = new Date(Date.UTC(year, month - 1, 1));
    const endDate = new Date(Date.UTC(year, month, 0));
    await submitRequest('/payroll/periods', 'POST', {
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
    }, () => setPeriodMonth(''));
  }

  async function periodAction(id: string, action: 'calculate' | 'review' | 'approve' | 'finalize') {
    await submitRequest(`/payroll/periods/${id}/${action}`, 'POST', {}, () => undefined);
  }

  async function showRecords(id: string) {
    setSelectedPeriodId(id);
    setError('');
    try {
      const result = await jsonRequest(`/payroll/periods/${id}/records`);
      setPeriodRecords(result as PayrollRecord[]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load payroll records.');
    }
  }

  async function endAssignment(assignment: Assignment) {
    const rawDate = window.prompt('Enter the last effective date (YYYY-MM-DD)');
    if (!rawDate) return;
    await submitRequest(
      `/payroll/salary-assignments/${assignment.id}/end-date`,
      'PATCH',
      { effectiveTo: new Date(`${rawDate}T00:00:00`).toISOString() },
      () => undefined,
    );
  }

  if (loading) return <main className="p-6 text-sm text-slate-500">Loading payroll…</main>;

  return (
    <main className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Payroll</h1>
        <p className="mt-1 text-sm text-slate-500">Monthly payroll processing, review, approval and payslip access.</p>
      </header>
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {accessMode === 'employee' ? (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <h2 className="border-b p-5 font-semibold">My payslips</h2>
          {ownRecords.length === 0 ? <p className="p-5 text-sm text-slate-500">No payslips are available.</p> : (
            <ul className="divide-y divide-slate-100">
              {ownRecords.map((record) => (
                <li key={record.id} className="flex flex-wrap items-center justify-between gap-3 p-5">
                  <div>
                    <p className="font-medium">{new Date(record.payrollPeriod.startDate).toLocaleDateString()} – {new Date(record.payrollPeriod.endDate).toLocaleDateString()}</p>
                    <p className="text-sm text-slate-500">{record.payrollPeriod.status} · {record.unpaidDays} unpaid days</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Basic pay {record.currency} {record.basePay ?? record.monthlyBaseSalary ?? '—'}</p>
                    <p className="font-semibold">{record.currency} {record.netPay}</p>
                    {record.payslipDetailLevel === 'DETAILED' && !!record.calculationDetails?.components?.length && <ul className="mt-2 space-y-1 border-t pt-2 text-left text-xs text-slate-600">{record.calculationDetails.components.map((component, index) => <li key={`${component.code}-${index}`} className="flex justify-between gap-3"><span>{component.code} ({component.type.toLowerCase()})</span><span>{record.currency} {component.amount}</span></li>)}</ul>}
                    <p className="text-xs text-slate-500">Gross {record.grossEarnings} · Deductions {record.totalDeductions}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : accessMode === 'manager' ? (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border bg-white p-4"><p className="text-sm text-slate-500">Active salary assignments</p><p className="mt-2 text-2xl font-semibold">{dashboard?.activeSalaryAssignments ?? 0}</p></div>
            <div className="rounded-xl border bg-white p-4"><p className="text-sm text-slate-500">Draft periods</p><p className="mt-2 text-2xl font-semibold">{dashboard?.periods.DRAFT ?? 0}</p></div>
            <div className="rounded-xl border bg-white p-4"><p className="text-sm text-slate-500">Awaiting approval</p><p className="mt-2 text-2xl font-semibold">{(dashboard?.periods.REVIEWED ?? 0) + (dashboard?.periods.APPROVED ?? 0)}</p></div>
            <div className="rounded-xl border bg-white p-4"><p className="text-sm text-slate-500">Finalized periods</p><p className="mt-2 text-2xl font-semibold">{dashboard?.periods.FINALIZED ?? 0}</p></div>
          </section>

          {permissions.includes('payroll.manage.salary') && <section className="grid gap-4 xl:grid-cols-2">
            <form onSubmit={createStructure} className="grid gap-3 rounded-xl border bg-white p-5">
              <h2 className="font-semibold">Salary structure</h2>
              <input required placeholder="Structure name" value={structureName} onChange={(event) => setStructureName(event.target.value)} className="rounded-md border px-3 py-2" />
              <div className="grid grid-cols-2 gap-3">
                <input required maxLength={3} pattern="[A-Z]{3}" placeholder="ISO currency" value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} className="rounded-md border px-3 py-2" />
                <input required type="number" min="0" step="0.01" placeholder="Monthly base salary" value={monthlyBaseSalary} onChange={(event) => setMonthlyBaseSalary(event.target.value)} className="rounded-md border px-3 py-2" />
              </div>
              <button disabled={busy} className="rounded-md bg-blue-700 px-4 py-2 text-sm text-white disabled:opacity-50">Create structure</button>
            </form>

            <form onSubmit={createComponent} className="grid gap-3 rounded-xl border bg-white p-5">
              <h2 className="font-semibold">Salary component</h2>
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Code" value={componentCode} onChange={(event) => setComponentCode(event.target.value)} className="rounded-md border px-3 py-2" />
                <input required placeholder="Name" value={componentName} onChange={(event) => setComponentName(event.target.value)} className="rounded-md border px-3 py-2" />
                <select value={componentType} onChange={(event) => setComponentType(event.target.value as 'EARNING' | 'DEDUCTION')} className="rounded-md border px-3 py-2"><option value="EARNING">Earning</option><option value="DEDUCTION">Deduction</option></select>
                <select value={componentCalculation} onChange={(event) => setComponentCalculation(event.target.value as 'FIXED' | 'PERCENT_OF_BASE')} className="rounded-md border px-3 py-2"><option value="FIXED">Fixed monthly amount</option><option value="PERCENT_OF_BASE">Percent of base</option></select>
              </div>
              <input required type="number" min="0" step="0.0001" placeholder="Default amount / percent" value={componentAmount} onChange={(event) => setComponentAmount(event.target.value)} className="rounded-md border px-3 py-2" />
              <button disabled={busy} className="rounded-md bg-blue-700 px-4 py-2 text-sm text-white disabled:opacity-50">Create component</button>
            </form>

            <form onSubmit={attachComponent} className="grid gap-3 rounded-xl border bg-white p-5">
              <h2 className="font-semibold">Add component to structure</h2>
              <select required value={attachStructureId} onChange={(event) => setAttachStructureId(event.target.value)} className="rounded-md border px-3 py-2"><option value="">Select structure</option>{structures.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.currency})</option>)}</select>
              <select required value={attachComponentId} onChange={(event) => setAttachComponentId(event.target.value)} className="rounded-md border px-3 py-2"><option value="">Select component</option>{components.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.type}</option>)}</select>
              <input required type="number" min="0" step="0.0001" placeholder="Amount / percent" value={attachAmount} onChange={(event) => setAttachAmount(event.target.value)} className="rounded-md border px-3 py-2" />
              <button disabled={busy} className="rounded-md border px-4 py-2 text-sm disabled:opacity-50">Add component</button>
            </form>

            <form onSubmit={assignStructure} className="grid gap-3 rounded-xl border bg-white p-5">
              <h2 className="font-semibold">Assign salary structure</h2>
              <select required value={assignmentEmployeeId} onChange={(event) => setAssignmentEmployeeId(event.target.value)} className="rounded-md border px-3 py-2"><option value="">Select employee</option>{employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.employeeId} · {employee.user.firstName} {employee.user.lastName}</option>)}</select>
              <select required value={assignmentStructureId} onChange={(event) => setAssignmentStructureId(event.target.value)} className="rounded-md border px-3 py-2"><option value="">Select structure</option>{structures.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.currency})</option>)}</select>
              <input required type="date" value={assignmentStart} onChange={(event) => setAssignmentStart(event.target.value)} className="rounded-md border px-3 py-2" />
              <button disabled={busy} className="rounded-md border px-4 py-2 text-sm disabled:opacity-50">Assign structure</button>
            </form>
          </section>}

          {permissions.includes('payroll.manage.salary') && (
            <section className="overflow-hidden rounded-xl border bg-white">
              <h2 className="border-b p-5 font-semibold">Salary assignments</h2>
              {assignments.length === 0 ? <p className="p-5 text-sm text-slate-500">No salary assignments found.</p> : (
                <ul className="divide-y divide-slate-100">
                  {assignments.map((assignment) => (
                    <li key={assignment.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-medium">{assignment.employeeProfile.employeeId} · {assignment.employeeProfile.user.firstName} {assignment.employeeProfile.user.lastName}</p>
                        <p className="text-sm text-slate-500">{assignment.salaryStructure.name} ({assignment.salaryStructure.currency}) · from {new Date(assignment.effectiveFrom).toLocaleDateString()}{assignment.effectiveTo ? ` to ${new Date(assignment.effectiveTo).toLocaleDateString()}` : ' · active'}</p>
                      </div>
                      {!assignment.effectiveTo && <button disabled={busy} onClick={() => void endAssignment(assignment)} className="rounded-md border px-3 py-1.5 text-sm disabled:opacity-50">End assignment</button>}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {permissions.includes('payroll.manage.periods') && <form onSubmit={createPeriod} className="flex flex-col gap-3 rounded-xl border bg-white p-5 sm:flex-row sm:items-end">
            <label className="grid gap-1 text-sm">Create monthly payroll period
              <input required type="month" value={periodMonth} onChange={(event) => setPeriodMonth(event.target.value)} className="rounded-md border px-3 py-2" />
            </label>
            <button disabled={busy || !periodMonth} className="rounded-md bg-blue-700 px-4 py-2 text-sm text-white disabled:opacity-50">Create draft period</button>
          </form>}

          <section className="overflow-hidden rounded-xl border bg-white">
            <h2 className="border-b p-5 font-semibold">Payroll history</h2>
            {periods.length === 0 ? <p className="p-5 text-sm text-slate-500">No payroll periods created.</p> : (
              <ul className="divide-y divide-slate-100">
                {periods.map((period) => (
                  <li key={period.id} className="flex flex-col gap-3 p-5 xl:flex-row xl:items-center xl:justify-between">
                    <div>
                      <p className="font-medium">{new Date(period.startDate).toLocaleDateString()} – {new Date(period.endDate).toLocaleDateString()}</p>
                      <p className="text-sm text-slate-500">{period.status} · {period._count.records} employees</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {(period.status === 'DRAFT' || period.status === 'CALCULATED') && permissions.includes('payroll.calculate') ? <button disabled={busy} onClick={() => void periodAction(period.id, 'calculate')} className="rounded-md border px-3 py-1.5 text-sm">Calculate</button> : null}
                      {period.status === 'CALCULATED' && permissions.includes('payroll.review') ? <button disabled={busy} onClick={() => void periodAction(period.id, 'review')} className="rounded-md border px-3 py-1.5 text-sm">Mark reviewed</button> : null}
                      {period.status === 'REVIEWED' && permissions.includes('payroll.approve') ? <button disabled={busy} onClick={() => void periodAction(period.id, 'approve')} className="rounded-md border px-3 py-1.5 text-sm">Approve</button> : null}
                      {period.status === 'APPROVED' && permissions.includes('payroll.finalize') ? <button disabled={busy} onClick={() => void periodAction(period.id, 'finalize')} className="rounded-md border px-3 py-1.5 text-sm">Finalize</button> : null}
                      {period.status !== 'DRAFT' && <button onClick={() => void showRecords(period.id)} className="rounded-md border px-3 py-1.5 text-sm">View payroll report</button>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {selectedPeriodId && (
            <section className="overflow-hidden rounded-xl border bg-white">
              <h2 className="border-b p-5 font-semibold">Payroll records</h2>
              {periodRecords.length === 0 ? <p className="p-5 text-sm text-slate-500">No records for this period.</p> : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-slate-500"><tr><th className="p-3">Employee</th><th className="p-3">Gross</th><th className="p-3">Deductions</th><th className="p-3">Net</th><th className="p-3">Unpaid days</th></tr></thead>
                    <tbody className="divide-y">{periodRecords.map((record) => <tr key={record.id}><td className="p-3">{record.employeeProfile?.employeeId} · {record.employeeProfile?.user.firstName} {record.employeeProfile?.user.lastName}</td><td className="p-3">{record.currency} {record.grossEarnings}</td><td className="p-3">{record.totalDeductions}</td><td className="p-3 font-medium">{record.netPay}</td><td className="p-3">{record.unpaidDays}</td></tr>)}</tbody>
                  </table>
                </div>
              )}
            </section>
          )}
          <p className="text-xs text-slate-500">Calculations use monthly calendar-day proration, approved unpaid leave and recorded ABSENT/HALF_DAY attendance. Deductions are only those configured in salary structures; statutory tax rules are not inferred.</p>
        </>
      ) : accessMode === 'denied' ? (
        <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          Payroll access is restricted. Employee payslips are available only to the employee and users with payroll viewing permission.
        </section>
      ) : null}
    </main>
  );
}
