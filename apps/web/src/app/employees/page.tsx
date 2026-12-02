'use client';

import EmployeeDirectory from '@/components/employees/EmployeeDirectory';
import Link from 'next/link';
import { fetchMe } from '@/lib/auth';
import { useEffect, useState } from 'react';

export default function EmployeesPage() {
  const [role, setRole] = useState<string | null>(null);
  useEffect(() => { void fetchMe().then((user) => setRole(user.role)).catch(() => setRole(null)); }, []);
  return <><div className="mb-4 flex justify-end">{(role === 'org_admin' || role === 'hr_manager') && <Link href="/settings/account-access" className="rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium">Manage account access</Link>}</div><EmployeeDirectory /></>;
}
