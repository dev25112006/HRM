'use client';

import { useEffect, useState, type FormEvent, type SVGProps } from 'react';
import { useRouter } from 'next/navigation';
import {
  createEmployee,
  fetchBranches,
  fetchDepartments,
  fetchDesignations,
  fetchEmployees,
  updateEmployee,
  type Employee,
} from '@/lib/employees';
import {
  EMPLOYMENT_STATUSES,
  EMPLOYMENT_TYPES,
  GENDERS,
} from '@/lib/employeeMockData';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Tabs } from '@/components/ui/Tabs';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { Card } from '@/components/ui/Card';

export type EmployeeFormMode = 'create' | 'edit';

export interface EmployeeFormProps {
  mode: EmployeeFormMode;
  initial?: Employee;
  onSave?: (employee: Employee) => void;
  onCancel?: () => void;
}

interface FormValues {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  employeeId: string;
  hireDate: string;
  employmentType: string;
  employmentStatus: string;
  branchId: string;
  departmentId: string;
  designationId: string;
  managerId: string;
  dateOfBirth: string;
  gender: string;
  nationality: string;
}

interface ReferenceOption {
  id: string;
  name: string;
}

const EMPTY_VALUES: FormValues = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  employeeId: '',
  hireDate: '',
  employmentType: 'FULL_TIME',
  employmentStatus: 'ACTIVE',
  branchId: '',
  departmentId: '',
  designationId: '',
  managerId: '',
  dateOfBirth: '',
  gender: '',
  nationality: '',
};

const TABS = [
  { id: 'personal', label: 'Personal Information' },
  { id: 'address', label: 'Address' },
  { id: 'employment', label: 'Employment Details' },
  { id: 'organization', label: 'Organization Details' },
  { id: 'emergency', label: 'Emergency Contact' },
  { id: 'additional', label: 'Additional Information' },
] as const;

type TabId = (typeof TABS)[number]['id'];

function tabForField(field: string): TabId {
  if (['hireDate', 'employmentType', 'employmentStatus', 'employeeId'].includes(field)) return 'employment';
  if (['branchId', 'departmentId', 'designationId', 'managerId'].includes(field)) return 'organization';
  if (['dateOfBirth', 'gender', 'nationality'].includes(field)) return 'additional';
  if (field === 'address') return 'address';
  if (field === 'emergencyContact') return 'emergency';
  return 'personal';
}

function IconUpload(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 16V4m0 0L7 9m5-5 5 5M5 14v5h14v-5" />
    </svg>
  );
}

function formValuesFromEmployee(employee: Employee): FormValues {
  return {
    firstName: employee.user.firstName,
    lastName: employee.user.lastName,
    email: employee.user.email,
    phone: employee.user.phone ?? '',
    employeeId: employee.employeeId,
    hireDate: employee.hireDate.slice(0, 10),
    employmentType: employee.employmentType,
    employmentStatus: employee.employmentStatus,
    branchId: employee.branchId ?? '',
    departmentId: employee.departmentId ?? '',
    designationId: employee.designationId ?? '',
    managerId: employee.managerId ?? '',
    dateOfBirth: employee.dateOfBirth?.slice(0, 10) ?? '',
    gender: employee.gender ?? '',
    nationality: employee.nationality ?? '',
  };
}

export function EmployeeForm({ mode, initial, onSave, onCancel }: EmployeeFormProps) {
  const router = useRouter();
  const [form, setForm] = useState<FormValues>(() =>
    mode === 'edit' && initial ? formValuesFromEmployee(initial) : { ...EMPTY_VALUES },
  );
  const [avatarPreview, setAvatarPreview] = useState<string | null>(initial?.user.avatarUrl ?? null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [activationLink, setActivationLink] = useState('');
  const [createdEmployee, setCreatedEmployee] = useState<Employee | null>(null);
  const [activeFormTab, setActiveFormTab] = useState<TabId>('personal');
  const [referenceError, setReferenceError] = useState<string | null>(null);
  const [departments, setDepartments] = useState<ReferenceOption[]>([]);
  const [designations, setDesignations] = useState<ReferenceOption[]>([]);
  const [branches, setBranches] = useState<ReferenceOption[]>([]);
  const [managers, setManagers] = useState<Employee[]>([]);

  useEffect(() => {
    if (mode === 'edit' && initial) {
      setForm(formValuesFromEmployee(initial));
      setAvatarPreview(initial.user.avatarUrl ?? null);
    } else {
      setForm({ ...EMPTY_VALUES });
      setAvatarPreview(null);
    }
    setErrors({});
    setSubmitError(null);
  }, [mode, initial]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchDepartments(),
      fetchDesignations(),
      fetchBranches(),
      fetchEmployees({ page: 1, pageSize: 100, status: 'ACTIVE' }),
    ])
      .then(([departmentOptions, designationOptions, branchOptions, employeeResult]) => {
        if (!active) return;
        setDepartments(departmentOptions);
        setDesignations(designationOptions);
        setBranches(branchOptions);
        setManagers(employeeResult.data);
      })
      .catch((error: unknown) => {
        if (active) {
          setReferenceError(
            error instanceof Error ? error.message : 'Failed to load employee reference data.',
          );
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const updateField = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    setForm((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => {
      if (!(key in previous)) return previous;
      const next = { ...previous };
      delete next[key];
      return next;
    });
  };

  const handleCancel = () => {
    if (onCancel) {
      onCancel();
      return;
    }
    router.push('/employees');
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    const nextErrors: Record<string, string> = {};
    if (!form.firstName.trim()) nextErrors.firstName = 'First name is required';
    if (!form.lastName.trim()) nextErrors.lastName = 'Last name is required';
    if (!form.email.trim()) nextErrors.email = 'Work email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      nextErrors.email = 'Enter a valid email address';
    }
    if (!form.hireDate) nextErrors.hireDate = 'Hire date is required';
    if (!form.employmentType) nextErrors.employmentType = 'Employment type is required';

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      const firstInvalidField = Object.keys(nextErrors)[0] ?? 'firstName';
      setActiveFormTab(tabForField(firstInvalidField));
      return;
    }

    setSaving(true);
    setSubmitError(null);
    const payload = {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      workEmail: form.email.trim(),
      phone: form.phone.trim() || undefined,
      hireDate: form.hireDate,
      employmentType: form.employmentType,
      employmentStatus: form.employmentStatus || undefined,
      branchId: form.branchId || undefined,
      departmentId: form.departmentId || undefined,
      designationId: form.designationId || undefined,
      managerId: form.managerId || undefined,
      dateOfBirth: form.dateOfBirth || undefined,
      gender: form.gender || undefined,
      nationality: form.nationality.trim() || undefined,
    };

    try {
      if (mode === 'edit' && !initial) {
        throw new Error('Employee data is not available for editing.');
      }
      const saved = mode === 'create'
        ? await createEmployee(payload)
        : await updateEmployee(initial!.id, payload);
      if (mode === 'create') {
        setCreatedEmployee(saved);
        const invite = (saved as typeof saved & { invitation?: { activationPath?: string } }).invitation;
        if (invite?.activationPath && typeof window !== 'undefined') setActivationLink(new URL(invite.activationPath, window.location.origin).toString());
      }
      onSave?.(saved);
      if (!onSave && mode === 'edit') router.push(`/employees/${saved.id}`);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Failed to save employee.');
    } finally {
      setSaving(false);
    }
  };

  const sectionContent: Record<TabId, React.ReactNode> = {
    personal: (
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2 flex items-center gap-4">
          {avatarPreview ? (
            <Avatar
              name={`${form.firstName} ${form.lastName}`}
              src={avatarPreview}
              size="xl"
            />
          ) : null}
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground transition-colors hover:bg-muted">
            <IconUpload className="h-4 w-4" />
            Preview photo
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(event) => {
                const file = event.currentTarget.files?.item(0);
                if (file) setAvatarPreview(URL.createObjectURL(file));
              }}
            />
          </label>
          <span className="text-xs text-muted-foreground">
            Photo preview only; the current employee API does not save profile images.
          </span>
        </div>
        <Input
          label="First name"
          value={form.firstName}
          onChange={(event) => updateField('firstName', event.target.value)}
          error={errors.firstName}
          required
        />
        <Input
          label="Last name"
          value={form.lastName}
          onChange={(event) => updateField('lastName', event.target.value)}
          error={errors.lastName}
          required
        />
        <Input
          label="Work email"
          type="email"
          value={form.email}
          onChange={(event) => updateField('email', event.target.value)}
          error={errors.email}
          required
        />
        <Input
          label="Phone"
          value={form.phone}
          onChange={(event) => updateField('phone', event.target.value)}
        />
        <Input
          label="Date of birth"
          type="date"
          value={form.dateOfBirth}
          onChange={(event) => updateField('dateOfBirth', event.target.value)}
        />
        <Select
          label="Gender"
          placeholder="Select gender"
          value={form.gender}
          onChange={(event) => updateField('gender', event.target.value)}
          options={GENDERS.map((gender) => ({ value: gender.id, label: gender.label }))}
        />
      </div>
    ),
    address: (
      <Card className="border-dashed">
        <p className="text-sm text-muted-foreground">
          Address details cannot be saved because the current employee API does not support them.
        </p>
      </Card>
    ),
    employment: (
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm text-muted-foreground">Employee ID is generated automatically when the employee record is created.</div>
        <Input
          label="Hire date"
          type="date"
          value={form.hireDate}
          onChange={(event) => updateField('hireDate', event.target.value)}
          error={errors.hireDate}
          required
        />
        <Select
          label="Employment type"
          value={form.employmentType}
          onChange={(event) => updateField('employmentType', event.target.value)}
          options={EMPLOYMENT_TYPES.map((type) => ({ value: type.id, label: type.label }))}
        />
        <Select
          label="Employment status"
          value={form.employmentStatus}
          onChange={(event) => updateField('employmentStatus', event.target.value)}
          options={EMPLOYMENT_STATUSES.map((status) => ({ value: status.id, label: status.label }))}
        />
      </div>
    ),
    organization: (
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Department"
          placeholder="Select department"
          value={form.departmentId}
          onChange={(event) => updateField('departmentId', event.target.value)}
          options={departments.map((department) => ({ value: department.id, label: department.name }))}
          hint={!departments.length ? 'No departments are configured in this organization.' : undefined}
        />
        <Select
          label="Designation"
          placeholder="Select designation"
          value={form.designationId}
          onChange={(event) => updateField('designationId', event.target.value)}
          options={designations.map((designation) => ({ value: designation.id, label: designation.name }))}
          hint={!designations.length ? 'No designations are configured in this organization.' : undefined}
        />
        <Select
          label="Branch"
          placeholder="Select branch"
          value={form.branchId}
          onChange={(event) => updateField('branchId', event.target.value)}
          options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
          hint={!branches.length ? 'No branches are configured in this organization.' : undefined}
        />
        <Select
          label="Manager"
          placeholder="No manager"
          value={form.managerId}
          onChange={(event) => updateField('managerId', event.target.value)}
          options={managers
            .filter((manager) => manager.id !== initial?.id)
            .map((manager) => ({
              value: manager.id,
              label: `${manager.user.firstName} ${manager.user.lastName}`,
            }))}
          hint={!managers.some((manager) => manager.id !== initial?.id) ? 'No other employees are available as reporting managers.' : undefined}
        />
      </div>
    ),
    emergency: (
      <Card className="border-dashed">
        <p className="text-sm text-muted-foreground">
          Emergency contact details cannot be saved because the current employee API does not support them.
        </p>
      </Card>
    ),
    additional: (
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Nationality"
          value={form.nationality}
          onChange={(event) => updateField('nationality', event.target.value)}
        />
        <p className="self-end pb-2 text-sm text-muted-foreground sm:col-span-2">
          Work location, skills, and notes are not supported by the current employee API and are not saved.
        </p>
      </div>
    ),
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {mode === 'create' ? 'Add employee' : 'Edit employee'}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {mode === 'create'
              ? 'Create a new employee record.'
              : `Edit details for ${initial?.user.firstName ?? ''} ${initial?.user.lastName ?? ''}.`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="ghost" onClick={handleCancel} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="solid" disabled={saving || (mode === 'create' && Boolean(createdEmployee))}>
            {saving ? 'Saving…' : createdEmployee ? 'Employee created' : mode === 'create' ? 'Create employee' : 'Save changes'}
          </Button>
        </div>
      </div>

      {referenceError && (
        <div className="rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger" role="alert">
          Failed to load employee reference data: {referenceError}
        </div>
      )}
      {createdEmployee && <div role="status" className="space-y-3 rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900"><div><p className="font-semibold">Employee created successfully.</p><p className="mt-1">{createdEmployee.employeeId} · {createdEmployee.user.firstName} {createdEmployee.user.lastName} has been added to this organization.</p></div>{activationLink && <div><p>Invitation email is not configured. Share this single-use activation link with the employee:</p><a className="mt-1 block break-all underline" href={activationLink}>{activationLink}</a></div>}<Button type="button" variant="outline" onClick={() => router.push('/employees')}>View employee directory</Button></div>}
      {submitError && (
        <div className="rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger" role="alert">
          {submitError}
        </div>
      )}
      {Object.keys(errors).length > 0 && <div role="alert" className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"><p className="font-semibold">The employee was not submitted. Fix the following fields:</p><ul className="list-inside list-disc">{Object.entries(errors).map(([field, message]) => <li key={field}>{message}</li>)}</ul><button type="button" onClick={() => setActiveFormTab(tabForField(Object.keys(errors)[0] ?? 'firstName'))} className="font-semibold underline">Go to the first field that needs attention</button></div>}

      <Tabs
        key={activeFormTab}
        items={TABS.map((tab) => ({ ...tab, content: sectionContent[tab.id] }))}
        defaultTab={activeFormTab}
        onChange={(tab) => setActiveFormTab(tab as TabId)}
      />

      <Card className="mt-6 border-dashed">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl bg-muted/30 p-3 text-center">
            <p className="text-xs text-muted-foreground">Department</p>
            <p className="mt-1 text-sm font-semibold text-foreground">
              {departments.find((department) => department.id === form.departmentId)?.name ?? '—'}
            </p>
          </div>
          <div className="rounded-xl bg-muted/30 p-3 text-center">
            <p className="text-xs text-muted-foreground">Designation</p>
            <p className="mt-1 text-sm font-semibold text-foreground">
              {designations.find((designation) => designation.id === form.designationId)?.name ?? '—'}
            </p>
          </div>
          <div className="rounded-xl bg-muted/30 p-3 text-center">
            <p className="text-xs text-muted-foreground">Employment type</p>
            <p className="mt-1 text-sm font-semibold text-foreground">
              {EMPLOYMENT_TYPES.find((type) => type.id === form.employmentType)?.label ?? '—'}
            </p>
          </div>
          <div className="rounded-xl bg-muted/30 p-3 text-center">
            <p className="text-xs text-muted-foreground">Status</p>
            <Badge variant={form.employmentStatus === 'ACTIVE' ? 'success' : 'default'}>
              {EMPLOYMENT_STATUSES.find((status) => status.id === form.employmentStatus)?.label ?? '—'}
            </Badge>
          </div>
        </div>
      </Card>
    </form>
  );
}
