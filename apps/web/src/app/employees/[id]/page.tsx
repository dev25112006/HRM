'use client';

import { EmployeeProfile } from '@/components/employees/EmployeeProfile';

export default function EmployeeProfilePage() {
  return <EmployeeProfile />;
}
'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { fetchEmployee, updateEmployeeStatus, type Employee } from '@/lib/employees';

export default function EmployeeProfilePage() {
  const params = useParams<{ id: string }>();
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    fetchEmployee(params.id)
      .then(setEmployee)
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load'));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!employee) return <p className="text-sm text-slate-500">Loading…</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {employee.user.firstName} {employee.user.lastName}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {employee.employeeId} · {employee.department?.name ?? 'No department'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/employees/${employee.id}/edit`}>
            <Button variant="outline" size="sm">
              Edit
            </Button>
          </Link>
          {employee.employmentStatus === 'ACTIVE' ? (
            <Button
              variant="danger"
              size="sm"
              onClick={async () => {
                if (!confirm('Deactivate this employee?')) return;
                await updateEmployeeStatus(employee.id, 'TERMINATED');
                load();
              }}
            >
              Deactivate
            </Button>
          ) : (
            <Button
              variant="solid"
              size="sm"
              onClick={async () => {
                await updateEmployeeStatus(employee.id, 'ACTIVE');
                load();
              }}
            >
              Reactivate
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
          <h2 className="mb-4 text-base font-semibold text-slate-900">Personal & contact</h2>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-4"><dt className="text-slate-500">Email</dt><dd className="text-slate-800">{employee.user.email}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-slate-500">Phone</dt><dd className="text-slate-800">{employee.user.phone ?? '—'}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-slate-500">Date of birth</dt><dd className="text-slate-800">{employee.dateOfBirth ? employee.dateOfBirth.slice(0, 10) : '—'}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-slate-500">Gender</dt><dd className="text-slate-800">{employee.gender ?? '—'}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-slate-500">Nationality</dt><dd className="text-slate-800">{employee.nationality ?? '—'}</dd></div>
          </dl>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
          <h2 className="mb-4 text-base font-semibold text-slate-900">Employment</h2>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-4"><dt className="text-slate-500">Status</dt><dd className="text-slate-800">{employee.employmentStatus.replace(/_/g, ' ')}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-slate-500">Type</dt><dd className="text-slate-800">{employee.employmentType.replace('_', ' ')}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-slate-500">Hire date</dt><dd className="text-slate-800">{employee.hireDate.slice(0, 10)}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-slate-500">Department</dt><dd className="text-slate-800">{employee.department?.name ?? '—'}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-slate-500">Designation</dt><dd className="text-slate-800">{employee.designation?.name ?? '—'}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-slate-500">Branch</dt><dd className="text-slate-800">{employee.branch?.name ?? '—'}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-slate-500">Manager</dt><dd className="text-slate-800">{employee.manager?.user ? `${employee.manager.user.firstName} ${employee.manager.user.lastName}` : '—'}</dd></div>
          </dl>
        </section>
      </div>

      <Link href="/employees" className="text-sm text-brand-600 hover:underline">
        ← Back to employees
      </Link>
    </div>
  );
}
