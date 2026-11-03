'use client';

import { EmployeeForm } from '@/components/employees/EmployeeForm';

export default function NewEmployeePage() {
  return <EmployeeForm mode="create" />;
}
import { EmployeeForm } from '@/components/employees/EmployeeForm';

export default function NewEmployeePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Add employee</h1>
        <p className="mt-1 text-sm text-slate-500">Create a new employee record.</p>
      </div>
      <EmployeeForm mode="create" />
    </div>
  );
}
