'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { StatCard } from '@/components/dashboard/StatCard';
import { AttendanceSummary } from '@/components/dashboard/AttendanceSummary';
import { DepartmentOverview } from '@/components/dashboard/DepartmentOverview';
import { RecentActivity } from '@/components/dashboard/RecentActivity';
import { PendingApprovals } from '@/components/dashboard/PendingApprovals';
import { UpcomingEvents } from '@/components/dashboard/UpcomingEvents';
import { AiInsights } from '@/components/dashboard/AiInsights';
import { WorkforceAnalytics } from '@/components/dashboard/WorkforceAnalytics';
import { fetchMe } from '@/lib/auth';
import { IconEmployees, IconAttendance, IconLeave, IconRecruitment, IconReports, IconCurrency } from '@/components/ui/icons';

const QUICK_ACTIONS = [
  { label: 'Add employee', href: '/employees/new', icon: IconEmployees },
  { label: 'Record attendance', href: '/attendance', icon: IconAttendance },
  { label: 'Apply for leave', href: '/leave/apply', icon: IconLeave },
  { label: 'Create job opening', href: '/recruitment', icon: IconRecruitment },
  { label: 'Generate report', href: '/reports', icon: IconReports },
];

export default function DashboardPage() {
  const [user, setUser] = useState<any | null>(null);
  const [organizationOverview, setOrganizationOverview] = useState<any | null>(null);
  const [apiStatus, setApiStatus] = useState<'connecting' | 'connected' | 'error'>('connecting');

  useEffect(() => {
    let isMounted = true;

    const loadUser = async () => {
      try {
        const me = await fetchMe();
        if (isMounted) setUser(me);
      } catch (err) {
        // Auth error - user not logged in
      }
    };

    const loadOrganizationOverview = async () => {
      try {
        const overview = await fetchPlatformOverview?.();
        if (isMounted) setOrganizationOverview(overview);
        if (isMounted) setApiStatus('connected');
      } catch (err) {
        if (isMounted) setApiStatus('error');
        // Platform overview not available or unauthenticated
      }
    };

    void loadUser();
    void loadOrganizationOverview();

    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  })();

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${greeting}, welcome back`}
        description={`Here is your workforce overview for ${today}.`}
        actions={
          <>
            <select
              className="h-10 rounded-lg border border-border bg-card px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
              aria-label="Date range"
              defaultValue="today"
            >
              <option value="today">Today</option>
              <option value="week">This week</option>
              <option value="month">This month</option>
            </select>
            <Button variant="outline" size="md">
              Refresh
            </Button>
          </>
        }
      />

      <div
        className={`flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 text-sm shadow-card ${
          apiStatus === 'connected'
            ? 'border-success/20 bg-success/5'
            : apiStatus === 'error'
              ? 'border-warning/20 bg-warning/5'
              : 'border-border bg-card'
        }`}
        role="status"
        aria-live="polite"
      >
        <span
          className={`h-2.5 w-2.5 rounded-full ${
            apiStatus === 'connected' ? 'bg-success' : apiStatus === 'error' ? 'bg-warning' : 'bg-muted-foreground animate-pulse'
          }`}
          aria-hidden="true"
        />
        <span className="font-medium text-foreground">
          {apiStatus === 'connecting' ? 'Checking API connection…' : apiStatus === 'connected' ? 'Connected to API' : 'API unavailable'}
        </span>
        <span className="text-muted-foreground">
          {apiStatus === 'connected'
            ? 'Backend health check succeeded.'
            : apiStatus === 'error'
              ? 'Running with demo data; backend is offline or unreachable.'
              : 'Contacting backend…'}
        </span>
        {apiStatus === 'error' && (
          <Button variant="ghost" size="sm" onClick={checkHealth} className="ml-auto">
            Retry
          </Button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          title="Total employees"
          value={user?.organization?._count?.employeeProfiles ?? 0}
          subtitle="All departments"
          trend={{ label: 'vs last month', value: 3, direction: 'up' }}
          variant="info"
          icon={IconEmployees}
        />
        <StatCard
          title="Present today"
          value={user?.organization?._count?.employeeProfiles ?? 0}
          subtitle="Checked in"
          trend={{ label: 'Attendance rate', value: 94, direction: 'up' }}
          variant="success"
          icon={IconAttendance}
        />
        <StatCard
          title="Absent today"
          value={0}
          subtitle="Not checked in"
          trend={{ label: 'vs yesterday', value: 2, direction: 'down' }}
          variant="danger"
          icon={IconEmployees}
        />
        <StatCard
          title="Pending leave requests"
          value={0}
          subtitle="Awaiting review"
          trend={{ label: 'Needs action', value: 0, direction: 'neutral' }}
          variant="warning"
          icon={IconLeave}
        />
        <StatCard
          title="Monthly payroll"
          value={0}
          subtitle="Current cycle"
          trend={{ label: 'vs last month', value: 4, direction: 'up' }}
          variant="default"
          icon={IconCurrency}
        />
      </div>


      <Card title="Quick actions">
        <p className="mb-3 text-sm text-muted-foreground">Jump to common HR tasks.</p>
        <div className="flex flex-wrap gap-2">
          {QUICK_ACTIONS.map((a) => {
            const Icon = a.icon;
            return (
              <Link key={a.href} href={a.href}>
                <Button variant="outline" size="sm">
                  <Icon className="h-4 w-4" />
                  {a.label}
                </Button>
              </Link>
            );
          })}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <AttendanceSummary />
        <WorkforceAnalytics />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <DepartmentOverview />
        <RecentActivity />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <PendingApprovals />
        <UpcomingEvents />
      </div>

      <AiInsights />

      <p className="text-center text-xs text-muted-foreground">
        Metrics above are demo fixtures for layout verification. Live data will replace them once modules are implemented.
      </p>
    </div>
  );
}
