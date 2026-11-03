'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  queryEmployees,
  updateEmployeeStatus,
  type Employee,
  EMPLOYMENT_TYPES,
  EMPLOYMENT_STATUSES,
} from '@/lib/employeeStore';
import { EMPLOYEE_REFERENCE_DATA } from '@/lib/employeeMockData';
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
import { IconEye, IconEdit, IconUser, IconSearch, IconX } from '@/components/ui/icons';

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

const PAGE_SIZE = 10;

export default function EmployeeDirectory() {
  const router = useRouter();
  const [data, setData] = useState<Employee[]>([]);
  const [meta, setMeta] = useState({ page: 1, pageSize: PAGE_SIZE, total: 0, totalPages: 1 });
  const [stats, setStats] = useState({ total: 0, active: 0, onLeave: 0, inactive: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [employmentType, setEmploymentType] = useState('');
  const [employmentStatus, setEmploymentStatus] = useState('');
  const [sortBy, setSortBy] = useState('joiningDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState<{ id: string; to: Employee['employmentStatus']; label: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await queryEmployees({
        search,
        department: department || undefined,
        employmentType: employmentType || undefined,
        employmentStatus: employmentStatus || undefined,
        sortBy,
        sortDir,
        page: meta.page,
        pageSize: meta.pageSize,
      });
      setData(result.data);
      setMeta(result.meta);
      setStats({
        total: result.data.length,
        active: result.data.filter((e) => e.employmentStatus === 'ACTIVE').length,
        onLeave: result.data.filter((e) => e.employmentStatus === 'LEAVE_WITHOUT_PAY').length,
        inactive: result.data.filter(
          (e) => e.employmentStatus === 'TERMINATED' || e.employmentStatus === 'RESIGNED' || e.employmentStatus === 'RETIRED'
        ).length,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load employees');
    } finally {
      setLoading(false);
    }
  }, [search, department, employmentType, employmentStatus, sortBy, sortDir, meta.page, meta.pageSize]);

  const handleSort = (key: string) => {
    setSortDir(sortBy === key && sortDir === 'asc' ? 'desc' : 'asc');
    setSortBy(key);
    setMeta((m) => ({ ...m, page: 1 }));
  };

  const resetFilters = () => {
    setSearch('');
    setDepartment('');
    setEmploymentType('');
    setEmploymentStatus('');
    setSortBy('joiningDate');
    setSortDir('desc');
    setMeta((m) => ({ ...m, page: 1 }));
  };

  const formattedDepartment = (dept: string) =>
    EMPLOYEE_REFERENCE_DATA.departments.find((d) => d.name === dept)?.name || dept;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee Directory"
        description="Manage your team and employee information."
        actions={
          <div className="flex items-center gap-2">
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

      {!loading && !error && data.length === 0 && (
        <EmptyState
          title="No employees found"
          description="Try adjusting your search or filters to find employees."
          action={<Button onClick={resetFilters}>Reset filters</Button>}
          className="max-w-md mx-auto"
        />
      )}

      {!loading && !error && data.length > 0 && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: 'Total Employees', value: stats.total, accent: 'bg-brand-50 text-brand-600' },
              { label: 'Active', value: stats.active, accent: 'bg-emerald-50 text-emerald-600' },
              { label: 'On Leave', value: stats.onLeave, accent: 'bg-amber-50 text-amber-600' },
              { label: 'Inactive', value: stats.inactive, accent: 'bg-rose-50 text-rose-600' },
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
                  onChange={(e) => setSearch(e.target.value)}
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
                options={EMPLOYEE_REFERENCE_DATA.departments.map((d) => ({ value: d.name, label: d.name }))}
                className="w-full sm:w-auto max-w-[220px]"
              />
              <Select
                label="Employment type"
                placeholder="All types"
                value={employmentType}
                onChange={(e) => { setEmploymentType(e.target.value); setMeta((m) => ({ ...m, page: 1 })); }}
                options={EMPLOYMENT_TYPES.map((t) => ({ value: t.id, label: t.label }))}
                className="w-full sm:w-auto max-w-[200px]"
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
                  <th scope="col" onClick={() => handleSort('firstName')}>
                    Employee <span className={`ml-1 text-xs ${sortBy === 'firstName' ? (sortDir === 'asc' ? '↑' : '↓') : ''}`} />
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
                  <th scope="col" onClick={() => handleSort('joiningDate')}>
                    Joining Date <span className={`ml-1 text-xs ${sortBy === 'joiningDate' ? (sortDir === 'asc' ? '↑' : '↓') : ''}`} />
                  </th>
                  <th scope="col" onClick={() => handleSort('employmentType')}>
                    Type <span className={`ml-1 text-xs ${sortBy === 'employmentType' ? (sortDir === 'asc' ? '↑' : '↓') : ''}`} />
                  </th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.map((emp) => {
                  const statusVariant = STATUS_VARIANT[emp.employmentStatus] ?? 'default';
                  const isActive = emp.employmentStatus === 'ACTIVE';
                  const name = `${emp.firstName} ${emp.lastName}`;
                  return (
                    <tr key={emp.id} className="transition-colors hover:bg-muted/50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={name} src={emp.avatarUrl} size="sm" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">{name}</p>
                            <p className="text-xs text-muted-foreground truncate">{emp.employeeId}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-foreground">{emp.email}</td>
                      <td className="px-4 py-3 text-sm text-foreground">{formattedDepartment(emp.department)}</td>
                      <td className="px-4 py-3 text-sm text-foreground">{emp.designation}</td>
                      <td className="px-4 py-3 text-sm text-foreground">{new Date(emp.joiningDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</td>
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
            Showing <b>{((meta.page - 1) * meta.pageSize) + 1}</b> to <b>{Math.min(meta.page * meta.pageSize, meta.total)}</b> of <b>{meta.total}</b> employees
          </div>
        </>
      )}

      {confirmOpen && (
        <ConfirmDialog
          open={confirmOpen}
          onClose={() => setConfirmOpen(false)}
          onConfirm={() => {
            if (!confirmTarget) return;
            void updateEmployeeStatus(confirmTarget.id, confirmTarget.to).then(() => {
              setConfirmOpen(false);
              setConfirmTarget(null);
              void load();
            });
          }}
          title={`Confirm ${confirmTarget?.label}`}
          description={`Are you sure you want to ${confirmTarget?.label.toLowerCase()} this employee?`}
          danger={confirmTarget?.to === 'TERMINATED'}
          confirmLabel={confirmTarget?.label}
        />
      )}
    </div>
  );
}