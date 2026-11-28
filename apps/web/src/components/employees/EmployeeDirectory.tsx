'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  fetchDepartments,
  fetchEmployeeStats,
  fetchEmployees,
  updateEmployeeStatus,
  type Employee,
  type EmployeeStats,
  type EmploymentStatus,
} from '@/lib/employees';
import { EMPLOYMENT_TYPES, EMPLOYMENT_STATUSES } from '@/lib/employeeMockData';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { Dropdown } from '@/components/ui/Dropdown';
import { IconUser, IconSearch, IconX } from '@/components/ui/icons';
import { EmployeeCsvImport } from './EmployeeCsvImport';

function IconEye({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function IconEdit({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z" />
    </svg>
  );
}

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

function labelFor(options: { id: string; label: string }[], value: string): string {
  return options.find((o) => o.id === value)?.label || value;
}

type EmployeeSortKey = 'name' | 'email' | 'department' | 'designation' | 'hireDate' | 'employmentType';

const PAGE_SIZE = 10;

export default function EmployeeDirectory() {
  const router = useRouter();
  const [data, setData] = useState<Employee[]>([]);
  const [meta, setMeta] = useState({ page: 1, pageSize: PAGE_SIZE, total: 0, totalPages: 1 });
  const [stats, setStats] = useState<EmployeeStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [referenceError, setReferenceError] = useState<string | null>(null);
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [statusActionError, setStatusActionError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [employmentStatus, setEmploymentStatus] = useState('');
  const [sortBy, setSortBy] = useState<EmployeeSortKey>('hireDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState<{ id: string; to: EmploymentStatus; label: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setStatsError(null);
    try {
      const [employeesResult, statsResult] = await Promise.allSettled([
        fetchEmployees({
          search: search.trim() || undefined,
          departmentId: department || undefined,
          status: employmentStatus || undefined,
          page: meta.page,
          pageSize: meta.pageSize,
        }),
        fetchEmployeeStats(),
      ]);

      if (employeesResult.status === 'rejected') throw employeesResult.reason;
      setData(employeesResult.value.data);
      setMeta(employeesResult.value.meta);

      if (statsResult.status === 'fulfilled') {
        setStats(statsResult.value);
      } else {
        setStats(null);
        setStatsError(
          statsResult.reason instanceof Error
            ? statsResult.reason.message
            : 'Unable to load employee statistics.',
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load employees');
    } finally {
      setLoading(false);
    }
  }, [search, department, employmentStatus, meta.page, meta.pageSize]);

  const handleSort = (key: EmployeeSortKey) => {
    setSortDir(sortBy === key && sortDir === 'asc' ? 'desc' : 'asc');
    setSortBy(key);
  };

  const resetFilters = () => {
    setSearch('');
    setDepartment('');
    setEmploymentStatus('');
    setSortBy('hireDate');
    setSortDir('desc');
    setMeta((m) => ({ ...m, page: 1 }));
  };

  const sortedData = useMemo(() => {
    const getSortValue = (employee: Employee): string => {
      switch (sortBy) {
        case 'name':
          return `${employee.user.firstName} ${employee.user.lastName}`;
        case 'email':
          return employee.user.email;
        case 'department':
          return employee.department?.name ?? '';
        case 'designation':
          return employee.designation?.name ?? '';
        case 'hireDate':
          return employee.hireDate;
        case 'employmentType':
          return employee.employmentType;
      }
    };

    return [...data].sort((a, b) => {
      const comparison = getSortValue(a).localeCompare(getSortValue(b), undefined, {
        numeric: true,
        sensitivity: 'base',
      });
      return sortDir === 'asc' ? comparison : -comparison;
    });
  }, [data, sortBy, sortDir]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    let active = true;
    fetchDepartments()
      .then((result) => {
        if (active) setDepartments(result);
      })
      .catch((err: unknown) => {
        if (active) {
          setReferenceError(
            err instanceof Error ? err.message : 'Unable to load department filters.',
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleStatusUpdate = async () => {
    if (!confirmTarget) return;
    setStatusActionError(null);
    try {
      await updateEmployeeStatus(confirmTarget.id, confirmTarget.to);
      setConfirmOpen(false);
      setConfirmTarget(null);
      await load();
    } catch (err) {
      setStatusActionError(
        err instanceof Error ? err.message : 'Unable to update employee status.',
      );
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee Directory"
        description="Manage your team and employee information."
        actions={
          <div className="flex items-center gap-2">
            <EmployeeCsvImport onComplete={() => { void load(); }} />
            <Button variant="outline" size="sm" onClick={resetFilters} disabled={loading}>
              Reset filters
            </Button>
            <Link href="/employees/new">
              <Button size="sm">Add Employee</Button>
            </Link>
          </div>
        }
      />

      {error && (
        <ErrorState title="Unable to load employees" description={error} onRetry={load} className="max-w-md mx-auto" />
      )}

      {statusActionError && (
        <div className="rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger" role="alert">
          {statusActionError}
        </div>
      )}

      {referenceError && (
        <div className="rounded-xl border border-warning/20 bg-warning/5 px-4 py-3 text-sm text-warning" role="status">
          Department filters are unavailable: {referenceError}
        </div>
      )}

      {statsError && (
        <div className="rounded-xl border border-warning/20 bg-warning/5 px-4 py-3 text-sm text-warning" role="status">
          Employee statistics are unavailable: {statsError}
        </div>
      )}

      {loading && !error && (
        <div className="rounded-xl border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground" role="status" aria-live="polite">
          Loading employees…
        </div>
      )}

      {!loading && !error && data.length === 0 && (
        <EmptyState
          title="No employees found"
          description="No employees match the current search and filters."
          action={<Button onClick={resetFilters}>Reset filters</Button>}
          className="max-w-md mx-auto"
        />
      )}

      {!loading && !error && data.length > 0 && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: 'Total Employees', value: stats?.total ?? 'Unavailable', accent: 'bg-brand-50 text-brand-600' },
              { label: 'Active', value: stats?.active ?? 'Unavailable', accent: 'bg-emerald-50 text-emerald-600' },
              { label: 'On Leave', value: stats?.onLeave ?? 'Unavailable', accent: 'bg-amber-50 text-amber-600' },
              { label: 'New Joiners (30 days)', value: stats?.newJoiners ?? 'Unavailable', accent: 'bg-rose-50 text-rose-600' },
            ].map((card) => (
              <Card key={card.label} className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{card.label}</p>
                    <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground">{card.value}</p>
                  </div>
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${card.accent}`}>
                    <span className="text-xs font-bold">{String(card.value).slice(0, 1)}</span>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <div className="rounded-xl border border-border bg-card p-4 shadow-card">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1">
                <IconSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                    onChange={(e) => { setSearch(e.target.value); setMeta((m) => ({ ...m, page: 1 })); }}
                  placeholder="Search by name, email, employee ID…"
                  aria-label="Search employees"
                  className="pl-10"
                />
              </div>
              <Select
                label="Department"
                placeholder="All departments"
                value={department}
                onChange={(e) => { setDepartment(e.target.value); setMeta((m) => ({ ...m, page: 1 })); }}
                options={departments.map((d) => ({ value: d.id, label: d.name }))}
                className="w-full sm:w-auto max-w-[220px]"
              />
              <Select
                label="Status"
                placeholder="All statuses"
                value={employmentStatus}
                onChange={(e) => { setEmploymentStatus(e.target.value); setMeta((m) => ({ ...m, page: 1 })); }}
                options={EMPLOYMENT_STATUSES.map((s) => ({ value: s.id, label: s.label }))}
                className="w-full sm:w-auto max-w-[200px]"
              />
            </div>
          </div>

          <div className="mt-4 overflow-x-auto rounded-xl border border-border bg-card">
            <table className="min-w-full divide-y divide-border text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th scope="col" onClick={() => handleSort('name')}>
                    Employee <span className={`ml-1 text-xs ${sortBy === 'name' ? (sortDir === 'asc' ? '↑' : '↓') : ''}`} />
                  </th>
                  <th scope="col" onClick={() => handleSort('email')}>
                    Email <span className={`ml-1 text-xs ${sortBy === 'email' ? (sortDir === 'asc' ? '↑' : '↓') : ''}`} />
                  </th>
                  <th scope="col" onClick={() => handleSort('department')}>
                    Department <span className={`ml-1 text-xs ${sortBy === 'department' ? (sortDir === 'asc' ? '↑' : '↓') : ''}`} />
                  </th>
                  <th scope="col" onClick={() => handleSort('designation')}>
                    Designation <span className={`ml-1 text-xs ${sortBy === 'designation' ? (sortDir === 'asc' ? '↑' : '↓') : ''}`} />
                  </th>
                  <th scope="col" onClick={() => handleSort('hireDate')}>
                    Joining Date <span className={`ml-1 text-xs ${sortBy === 'hireDate' ? (sortDir === 'asc' ? '↑' : '↓') : ''}`} />
                  </th>
                  <th scope="col" onClick={() => handleSort('employmentType')}>
                    Type <span className={`ml-1 text-xs ${sortBy === 'employmentType' ? (sortDir === 'asc' ? '↑' : '↓') : ''}`} />
                  </th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sortedData.map((emp) => {
                  const statusVariant = STATUS_VARIANT[emp.employmentStatus] ?? 'default';
                  const isActive = emp.employmentStatus === 'ACTIVE';
                  const name = `${emp.user.firstName} ${emp.user.lastName}`;
                  return (
                    <tr key={emp.id} className="transition-colors hover:bg-muted/50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={name} src={emp.user.avatarUrl ?? undefined} size="sm" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">{name}</p>
                            <p className="text-xs text-muted-foreground truncate">{emp.employeeId}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-foreground">{emp.user.email}</td>
                      <td className="px-4 py-3 text-sm text-foreground">{emp.department?.name ?? '—'}</td>
                      <td className="px-4 py-3 text-sm text-foreground">{emp.designation?.name ?? '—'}</td>
                      <td className="px-4 py-3 text-sm text-foreground">{new Date(emp.hireDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                      <td className="px-4 py-3 text-sm text-foreground">{labelFor(EMPLOYMENT_TYPES, emp.employmentType)}</td>
                      <td className="px-4 py-3">
                        <Badge variant={statusVariant}>{STATUS_LABEL[emp.employmentStatus] ?? emp.employmentStatus}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <span className="relative inline-block">
                          <Dropdown
                            trigger={<Button variant="ghost" size="icon" aria-label={`Actions for ${name}`}><IconUser className="h-4 w-4" /></Button>}
                            items={[
                              { id: 'view', label: 'View', icon: <IconEye className="h-4 w-4" />, onClick: () => router.push(`/employees/${emp.id}`) },
                              { id: 'edit', label: 'Edit', icon: <IconEdit className="h-4 w-4" />, onClick: () => router.push(`/employees/${emp.id}/edit`) },
                              { id: isActive ? 'deactivate' : 'activate', label: isActive ? 'Deactivate' : 'Activate', danger: isActive, icon: <IconX className="h-4 w-4" />, onClick: () => { setConfirmTarget({ id: emp.id, to: isActive ? 'TERMINATED' : 'ACTIVE', label: isActive ? 'Deactivate' : 'Activate' }); setConfirmOpen(true); } },
                            ]}
                          />
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Pagination
            page={meta.page}
            pageSize={meta.pageSize}
            total={meta.total}
            onPageChange={(page) => setMeta((m) => ({ ...m, page }))}
            onPageSizeChange={(size) => setMeta((m) => ({ ...m, pageSize: size, page: 1 }))}
          />

          <div className="mt-2 text-xs text-muted-foreground">
            Sorting applies to the current page; the API does not expose server-side sorting.
          </div>
        </>
      )}

      {confirmOpen && (
        <ConfirmDialog
          open={confirmOpen}
          onClose={() => setConfirmOpen(false)}
          onConfirm={() => { void handleStatusUpdate(); }}
          title={`Confirm ${confirmTarget?.label}`}
          description={`Are you sure you want to ${confirmTarget?.label.toLowerCase()} this employee?`}
          danger={confirmTarget?.to === 'TERMINATED'}
          confirmLabel={confirmTarget?.label}
        />
      )}
    </div>
  );
}
