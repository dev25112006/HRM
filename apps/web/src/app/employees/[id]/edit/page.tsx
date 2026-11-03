'use client';

import { EmployeeForm, type EmployeeFormMode } from '@/components/employees/EmployeeForm';

export default function EditEmployeePage() {
  return <EmployeeForm mode="edit" />;
}
'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { fetchEmployee } from '@/lib/employees';
import { EmployeeForm } from '@/components/employees/EmployeeForm';
import type { Employee } from '@/lib/employees';

export default function EditEmployeePage() {
  const params = useParams<{ id: string }>();
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchEmployee(params.id)
      .then(setEmployee)
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load'));
  }, [params.id]);

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!employee) return <p className="text-sm text-slate-500">Loading…</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Edit employee</h1>
        <p className="mt-1 text-sm text-slate-500">
          {employee.user.firstName} {employee.user.lastName}
        </p>
      </div>
      <EmployeeForm mode="edit" initial={employee} />
    </div>
  );
}
