'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/use-auth';
import { PageHeader } from '@/components/ui/PageHeader';
import { DashboardAnalytics } from '@/components/dashboard/DashboardAnalytics';

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  useEffect(() => { if (!loading && user?.role === 'employee') router.replace('/employee/dashboard'); }, [loading, user, router]);
  if (loading || user?.role === 'employee') return <div aria-busy="true" className="h-48 animate-pulse rounded-xl bg-muted" />;

  const actions = [
    { label: 'Add employee', href: '/employees/new', permission: 'employees.create' },
    { label: 'Attendance', href: '/attendance', permission: 'attendance.view' },
    { label: 'Leave requests', href: '/leave', permission: 'leave.view' },
    { label: 'Recruitment', href: '/recruitment', permission: 'recruitment.view.dashboard' },
    { label: 'Reports', href: '/reports', permission: 'employees.view' },
  ].filter((item) => user?.role === 'org_admin' || user?.permissions.includes(item.permission));
  return <div className="space-y-6">
    <PageHeader title={`Welcome${user?.firstName ? `, ${user.firstName}` : ' back'}`} description={user?.role === 'hr_manager' ? 'HR operations, workforce trends, and pending people tasks.' : 'Organization workforce analytics and HR operations.'} />
    <DashboardAnalytics user={user} />
    <section className="rounded-xl border border-border bg-card p-5"><h2 className="font-semibold">Quick actions</h2><div className="mt-3 flex flex-wrap gap-2">{actions.map((item) => <Link key={item.href} href={item.href} className="rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-muted">{item.label}</Link>)}</div></section>
  </div>;
}
