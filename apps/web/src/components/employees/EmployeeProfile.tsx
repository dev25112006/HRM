'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { getEmployee, updateEmployeeStatus, type Employee } from '@/lib/employeeStore';
import { EMPLOYEE_REFERENCE_DATA } from '@/lib/employeeMockData';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { Tabs } from '@/components/ui/Tabs';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/EmptyState';
import { IconEdit, IconUser, IconCalendar, IconLocation, IconMail, IconPhone, IconUsers, IconDocument, IconChevronRight } from '@/components/ui/icons';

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
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    getEmployee(params.id as string)
      .then(setEmployee)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load employee'))
      .finally(() => setLoading(false));
  }, [params.id]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  const handleStatusChange = async (status: Employee['employmentStatus']) => {
    if (!employee) return;
    await updateEmployeeStatus(employee.id, status);
    setEmployee((prev) => prev ? { ...prev, employmentStatus: status } : null);
    load();
  };

  const fullName = employee ? `${employee.firstName} ${employee.lastName}` : '';
  const formattedDepartment = employee
    ? EMPLOYEE_REFERENCE_DATA.departments.find((d) => d.name === employee.department)?.name || employee.department
    : '';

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
          <Card className="overflow-hidden">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="flex flex-col items-center gap-3 sm:flex-row">
                <Avatar name={fullName} src={employee.avatarUrl} size="xl" />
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
                    <IconEdit className="h-4 w-4" />
                    Edit
                  </Button>
                </Link>
                <Button
                  variant={employee.employmentStatus === 'ACTIVE' ? 'danger' : 'solid'}
                  size="sm"
                  onClick={() => handleStatusChange(employee.employmentStatus === 'ACTIVE' ? 'TERMINATED' : 'ACTIVE')}
                >
                  {employee.employmentStatus === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}
                </Button>
              </div>
            </div>
          </Card>

          <Tabs
            items={[
              { id: 'overview', label: 'Overview' },
              { id: 'employment', label: 'Employment' },
              { id: 'documents', label: 'Documents' },
              { id: 'activity', label: 'Activity' },
            ]}
            defaultTab="overview"
          />

          <div className="space-y-6">
            <section id="overview">
              <Card title="Personal information">
                <dl className="grid gap-4 sm:grid-cols-2">
                  <InfoRow label="Date of birth" value={formatDate(employee.dateOfBirth)} />
                  <InfoRow label="Gender" value={employee.gender ? employee.gender.replace(/_/g, ' ') : '—'} />
                  <InfoRow label="Phone" value={employee.phone ?? '—'} />
                  <InfoRow label="Email" value={employee.email} />
                </dl>
              </Card>
            </section>

            <section id="contact">
              <Card title="Contact information">
                <dl className="grid gap-4 sm:grid-cols-2">
                  <InfoRow label="Work location" value={employee.workLocation ?? '—'} />
                  <InfoRow label="Country" value={employee.address.country ?? '—'} />
                  <InfoRow label="City / State" value={`${employee.address.city ?? '—'}, ${employee.address.state ?? '—'}`} />
                  <InfoRow label="Postal code" value={employee.address.postalCode ?? '—'} />
                </dl>
              </Card>
            </section>

            <section id="emergency">
              <Card title="Emergency contact">
                <dl className="grid gap-4 sm:grid-cols-2">
                  <InfoRow label="Name" value={employee.emergencyContact.name ?? '—'} />
                  <InfoRow label="Relationship" value={employee.emergencyContact.relationship ?? '—'} />
                  <InfoRow label="Phone" value={employee.emergencyContact.phone ?? '—'} />
                </dl>
              </Card>
            </section>
          </div>
          <div className="space-y-6">

          <section id="employment">
            <Card title="Employment information">
              <dl className="grid gap-4 sm:grid-cols-2">
                <InfoRow label="Employee ID" value={employee?.employeeId ?? '—'} />
                <InfoRow label="Joining date" value={formatDate(employee?.joiningDate ?? null)} />
                <InfoRow label="Employment type" value={employee?.employmentType?.replace(/_/g, ' ') ?? '—'} />
                <InfoRow label="Work location" value={employee?.workLocation ?? '—'} />
                <InfoRow label="Department" value={formattedDepartment} />
                <InfoRow label="Designation" value={employee?.designation ?? '—'} />
                <InfoRow label="Reporting manager" value={employee?.manager ?? '—'} />
              </dl>
            </Card>
          </section>

          <section id="documents">
            <Card title="Documents">
              {employee?.documents && employee.documents.length > 0 ? (
                <ul className="space-y-3">
                  {employee.documents.map((doc) => (
                    <li key={doc.id} className="flex items-center justify-between gap-4 rounded-xl border border-border p-3">
                      <div>
                        <p className="text-sm font-medium text-foreground">{doc.name}</p>
                        <p className="text-xs text-muted-foreground">{doc.fileType} · {formatBytes(doc.fileSize)}</p>
                        <p className="text-xs text-muted-foreground">Uploaded {formatDate(doc.uploadedAt)}</p>
                      </div>
                      <div className="flex gap-2">
                        <Button variant="ghost" size="sm">Preview</Button>
                        <Button variant="outline" size="sm">Download</Button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  title="No documents"
                  description="This employee has no uploaded documents."
                  action={<Button variant="outline" size="sm">Upload document</Button>}
                />
              )}
              <p className="mt-2 text-xs text-muted-foreground">Documents are managed via the employee document module and are not persisted to a backend.</p>
            </Card>
          </section>

          <section id="activity">
            <Card title="Activity timeline">
              {employee?.activities && employee.activities.length > 0 ? (
                <ol className="space-y-4">
                  {employee.activities.map((act) => (
                    <li key={act.id} className="flex gap-3">
                      <span className="flex h-2 w-2 shrink-0 rounded-full bg-primary" />
                      <div className="min-w-0">
                        <p className="text-sm text-foreground">
                          <span className="font-medium">{act.actor}</span> {act.action}
                        </p>
                        <p className="text-xs text-muted-foreground">{act.time} · {act.entity}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <EmptyState title="No activity" description="There is no recent activity recorded for this employee." />
              )}
            </Card>
          </section>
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

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

