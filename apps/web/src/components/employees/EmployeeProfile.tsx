'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { fetchEmployee, updateEmployeeStatus, type Employee } from '@/lib/employees';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { Tabs } from '@/components/ui/Tabs';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/EmptyState';

const STATUS_VARIANT: Record<string, 'success' | 'warning' | 'danger'> = {
  ACTIVE: 'success',
  LEAVE_WITHOUT_PAY: 'warning',
  TERMINATED: 'danger',
  RESIGNED: 'danger',
  RETIRED: 'danger',
};

const STATUS_LABEL: Record<string, string> = {
  ACTIVE: 'Active',
  LEAVE_WITHOUT_PAY: 'On Leave',
  TERMINATED: 'Terminated',
  RESIGNED: 'Resigned',
  RETIRED: 'Retired',
};

const formatDate = (iso: string | null): string => {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
};

export default function EmployeeProfile() {
  const params = useParams<{ id: string | undefined }>();
  const employeeId = params?.id;

  const [employee, setEmployee] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusChanging, setStatusChanging] = useState(false);
  const [statusChangeError, setStatusChangeError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    if (employeeId) {
      fetchEmployee(employeeId)
        .then(setEmployee)
        .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load employee'))
    } else {
      setError('Employee ID is required');
    }
    setLoading(false);
  }, [employeeId]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employeeId]);

  // ... rest stays the same

  const handleStatusChange = async (status: Employee['employmentStatus']) => {
    if (!employee || statusChanging) return;
    setStatusChanging(true);
    setStatusChangeError(null);
    try {
      const updatedEmployee = await updateEmployeeStatus(employee.id, status);
      setEmployee(updatedEmployee);
    } catch (err) {
      setStatusChangeError(
        err instanceof Error ? err.message : 'Failed to update employee status',
      );
    } finally {
      setStatusChanging(false);
    }
  };

  const fullName = employee ? `${employee.user.firstName} ${employee.user.lastName}` : '';
  const formattedDepartment = employee?.department?.name ?? '—';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee Profile"
        description="A complete overview of an employee record."
        breadcrumbs={
          <nav aria-label="Breadcrumb" className="text-xs text-muted-foreground">
            <Link href="/dashboard" className="hover:text-foreground transition-colors">Home</Link>{' / '}
            <Link href="/employees" className="hover:text-foreground transition-colors">Employees</Link>{' / '}
            <span className="font-medium text-foreground capitalize">Profile</span>
          </nav>
        }
      />

      {error && <ErrorState title="Unable to load employee" description={error} onRetry={load} className="max-w-md mx-auto" />}

      {!loading && !error && employee && (
        <div className="space-y-6">
          {statusChangeError && (
            <div className="rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger" role="alert">
              {statusChangeError}
            </div>
          )}
          <Card className="overflow-hidden">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="flex flex-col items-center gap-3 sm:flex-row">
                <Avatar name={fullName} src={employee.user.avatarUrl ?? null} size="xl" />
                <div className="space-y-1 text-center sm:text-left">
                  <h1 className="text-2xl font-semibold tracking-tight text-foreground">{fullName}</h1>
                  <p className="text-sm text-muted-foreground">
                    <Badge variant={STATUS_VARIANT[employee.employmentStatus]}>{STATUS_LABEL[employee.employmentStatus]}</Badge>
                  </p>
                  <p className="text-sm text-muted-foreground">{employee.employeeId}</p>
                  <p className="text-sm text-muted-foreground">{formattedDepartment}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 sm:justify-end">
                <Link href={`/employees/${employee.id}/edit`}>
                  <Button variant="outline" size="sm">
                    Edit
                  </Button>
                </Link>
                <Button
                  variant={employee.employmentStatus === 'ACTIVE' ? 'danger' : 'solid'}
                  size="sm"
                  disabled={statusChanging}
                  onClick={() => handleStatusChange(employee.employmentStatus === 'ACTIVE' ? 'TERMINATED' : 'ACTIVE')}
                >
                  {statusChanging
                    ? 'Updating…'
                    : employee.employmentStatus === 'ACTIVE'
                      ? 'Deactivate'
                      : 'Reactivate'}
                </Button>
              </div>
            </div>
          </Card>

          <Tabs
            items={[
              { id: 'overview', label: 'Overview', content: <Link href="#overview" className="text-sm text-primary hover:underline">View overview details</Link> },
              { id: 'employment', label: 'Employment', content: <Link href="#employment" className="text-sm text-primary hover:underline">View employment details</Link> },
              { id: 'documents', label: 'Documents', content: <Link href="#documents" className="text-sm text-primary hover:underline">View document details</Link> },
              { id: 'activity', label: 'Activity', content: <Link href="#activity" className="text-sm text-primary hover:underline">View activity details</Link> },
            ]}
            defaultTab="overview"
          />

          <div className="space-y-6">
            <section id="overview">
              <Card title="Personal information">
                <dl className="grid gap-4 sm:grid-cols-2">
                  <InfoRow label="Date of birth" value={formatDate(employee.dateOfBirth ?? null)} />
                  <InfoRow label="Gender" value={employee.gender ? employee.gender.replace(/_/g, ' ') : '—'} />
                  <InfoRow label="Phone" value={employee.user.phone ?? '—'} />
                  <InfoRow label="Email" value={employee.user.email} />
                </dl>
              </Card>
            </section>

            <section id="contact">
              <Card title="Contact information">
                <dl className="grid gap-4 sm:grid-cols-2">
                  <InfoRow label="Branch" value={employee.branch?.name ?? '—'} />
                  <InfoRow label="Department" value={employee.department?.name ?? '—'} />
                  <InfoRow label="Designation" value={employee.designation?.name ?? '—'} />
                  <InfoRow label="Reporting manager" value={employee.manager?.user ? `${employee.manager.user.firstName} ${employee.manager.user.lastName}` : '—'} />
                </dl>
              </Card>
            </section>

            <section id="emergency">
              <Card title="Emergency contact">
                <EmptyState
                  title="Emergency contact unavailable"
                  description="Emergency contact details are not included in the employee profile API response."
                />
              </Card>
            </section>
          </div>
          <div className="space-y-6">

          <section id="employment">
            <Card title="Employment information">
              <dl className="grid gap-4 sm:grid-cols-2">
                <InfoRow label="Employee ID" value={employee?.employeeId ?? '—'} />
                <InfoRow label="Joining date" value={formatDate(employee.hireDate)} />
                <InfoRow label="Employment type" value={employee?.employmentType?.replace(/_/g, ' ') ?? '—'} />
                <InfoRow label="Branch" value={employee.branch?.name ?? '—'} />
                <InfoRow label="Department" value={formattedDepartment} />
                <InfoRow label="Designation" value={employee.designation?.name ?? '—'} />
                <InfoRow label="Reporting manager" value={employee.manager?.user ? `${employee.manager.user.firstName} ${employee.manager.user.lastName}` : '—'} />
              </dl>
            </Card>
          </section>

          <section id="documents">
            <Card title="Documents">
              <EmptyState
                title="Documents unavailable"
                description="Document details are not included in the employee profile API response."
              />
            </Card>
          </section>

          <section id="activity">
            <Card title="Activity timeline">
              <EmptyState
                title="Activity unavailable"
                description="Activity details are not included in the employee profile API response."
              />
            </Card>
          </section>
        </div>
      </div>
      )}
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm text-foreground">{value}</dd>
    </div>
  );
}
