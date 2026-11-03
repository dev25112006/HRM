'use client';

import { useCallback, useState, useEffect } from 'react';
import Link from 'next/link';
import {
  createEmployee,
  updateEmployee,
  type Employee,
  EMPLOYMENT_TYPES,
  EMPLOYMENT_STATUSES,
  GENDERS,
  EMPLOYEE_REFERENCE_DATA,
} from '@/lib/employeeStore';
import { EMPLOYEE_REFERENCE_DATA } from '@/lib/employeeMockData';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Tabs } from '@/components/ui/Tabs';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { Card } from '@/components/ui/Card';
import { IconUpload } from '@/components/ui/icons';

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
  dateOfBirth: string | null;
  gender: string | null;
  avatarUrl: string | null;
  street: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
  employeeId: string;
  joiningDate: string;
  employmentType: string;
  workLocation: string;
  employmentStatus: string;
  department: string;
  designation: string;
  manager: string | null;
  emergencyName: string;
  emergencyRelationship: string;
  emergencyPhone: string;
  skills: string[];
  notes: string | null;
}

const EMPTY_VALUES: FormValues = {
  firstName: '', lastName: '', email: '', phone: '', dateOfBirth: null, gender: null, avatarUrl: null,
  street: '', city: '', state: '', country: '', postalCode: '',
  employeeId: '', joiningDate: '', employmentType: 'FULL_TIME', workLocation: '', employmentStatus: 'ACTIVE',
  department: '', designation: '', manager: null,
  emergencyName: '', emergencyRelationship: '', emergencyPhone: '',
  skills: [], notes: null,
};

const REQUIRED_FIELDS: (keyof FormValues)[] = [
  'firstName', 'lastName', 'email', 'phone', 'employeeId', 'joiningDate',
  'employmentType', 'workLocation', 'employmentStatus', 'department', 'designation',
  'emergencyName', 'emergencyRelationship', 'emergencyPhone',
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[\d\s\+-]{7,}$/;

function required(label: string, value: unknown): string | null {
  if (value === null || value === undefined) return `${label} is required`;
  if (typeof value === 'string' && !value.trim()) return `${label} is required`;
  if (Array.isArray(value) && value.length === 0) return `${label} is required`;
  return null;
}

function mapSkills(raw: string): string[] {
  return raw
    .split(/[,;]+/)
    .map((s) => s.trim().replace(/^#/, ''))
    .filter(Boolean);
}

const TABS = [
  { id: 'personal', label: 'Personal Information' },
  { id: 'address', label: 'Address' },
  { id: 'employment', label: 'Employment Details' },
  { id: 'organization', label: 'Organization Details' },
  { id: 'emergency', label: 'Emergency Contact' },
  { id: 'additional', label: 'Additional Information' },
];

export function EmployeeForm({ mode, initial, onSave, onCancel }: EmployeeFormProps) {
  const [form, setForm] = useState<FormValues>(() => {
    if (mode === 'edit' && initial) {
      return {
        firstName: initial.user.firstName, lastName: initial.user.lastName, email: initial.user.email,
        phone: initial.user.phone ?? '', dateOfBirth: initial.dateOfBirth ?? null, gender: initial.gender ?? null,
        avatarUrl: initial.avatarUrl ?? null, street: initial.address.street, city: initial.address.city,
        state: initial.address.state, country: initial.address.country, postalCode: initial.address.postalCode,
        employeeId: initial.employeeId, joiningDate: initial.joiningDate, employmentType: initial.employmentType,
        workLocation: initial.workLocation, employmentStatus: initial.employmentStatus,
        department: initial.department, designation: initial.designation, manager: initial.manager ?? null,
        emergencyName: initial.emergencyContact.name, emergencyRelationship: initial.emergencyContact.relationship,
        emergencyPhone: initial.emergencyContact.phone, skills: initial.skills, notes: initial.notes,
      };
    }
    return { ...EMPTY_VALUES };
  });

  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('personal');

  useEffect(() => {
    setErrors({});
    setSubmitError(null);
    if (mode === 'edit' && initial) {
      setForm({
        firstName: initial.user.firstName, lastName: initial.user.lastName, email: initial.user.email,
        phone: initial.user.phone ?? '', dateOfBirth: initial.dateOfBirth ?? null, gender: initial.gender ?? null,
        avatarUrl: initial.avatarUrl ?? null, street: initial.address.street, city: initial.address.city,
        state: initial.address.state, country: initial.address.country, postalCode: initial.address.postalCode,
        employeeId: initial.employeeId, joiningDate: initial.joiningDate, employmentType: initial.employmentType,
        workLocation: initial.workLocation, employmentStatus: initial.employmentStatus,
        department: initial.department, designation: initial.designation, manager: initial.manager ?? null,
        emergencyName: initial.emergencyContact.name, emergencyRelationship: initial.emergencyContact.relationship,
        emergencyPhone: initial.emergencyContact.phone, skills: initial.skills, notes: initial.notes,
      });
      setAvatarPreview(initial.avatarUrl ?? null);
    } else {
      setForm({ ...EMPTY_VALUES });
      setAvatarPreview(null);
    }
  }, [mode, initial]);

  const updateField = useCallback(
    <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
      setForm((prev) => ({ ...prev, [key]: value }));
      setErrors((prev) => {
        if (!(key in prev)) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    },
    []
  );

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarPreview(URL.createObjectURL(file));
    updateField('avatarUrl', URL.createObjectURL(file));
  };

  const sectionContent: Record<string, React.ReactNode> = {
    personal: (
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          {form.avatarPreview ? (
            <Avatar name={`${form.firstName} ${form.lastName}`} src={form.avatarPreview} size="xl" className="mb-2" />
          ) : (
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground hover:bg-muted transition-colors">
              <IconUpload className="h-4 w-4" />
              Upload photo
              <input type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
            </label>
          )}
          {form.avatarPreview && (
            <button
              type="button"
              className="mt-2 text-xs text-muted-foreground underline hover:text-foreground"
              onClick={() => {
                setAvatarPreview(null);
                updateField('avatarUrl', null);
              }}
            >
              Remove photo
            </button>
          )}
        </div>
        <Input label="First name" value={form.firstName} onChange={(e) => updateField('firstName', e.target.value)} error={errors.firstName} />
        <Input label="Last name" value={form.lastName} onChange={(e) => updateField('lastName', e.target.value)} error={errors.lastName} />
        <Input label="Email" type="email" value={form.email} onChange={(e) => updateField('email', e.target.value)} error={errors.email} />
        <Input label="Phone" value={form.phone} onChange={(e) => updateField('phone', e.target.value)} error={errors.phone} />
        <Input
          label="Date of birth"
          type="date"
          value={form.dateOfBirth ?? ''}
          onChange={(e) => updateField('dateOfBirth', e.target.value ? e.target.value : null)}
        />
        <Select
          label="Gender"
          placeholder="Select gender"
          value={form.gender ?? ''}
          onChange={(e) => updateField('gender', e.target.value || null)}
          options={GENDERS.map((g) => ({ value: g.id, label: g.label }))}
        />
      </div>
    ),

    address: (
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Address" value={form.street} onChange={(e) => updateField('street', e.target.value)} />
        <Input label="City" value={form.city} onChange={(e) => updateField('city', e.target.value)} />
        <Input label="State / Province" value={form.state} onChange={(e) => updateField('state', e.target.value)} />
        <Input label="Country" value={form.country} onChange={(e) => updateField('country', e.target.value)} />
        <Input label="Postal code" value={form.postalCode} onChange={(e) => updateField('postalCode', e.target.value)} />
      </div>
    ),

// __FORM_RETURN_AFTER_ADDRESS__
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {mode === 'create' ? 'Add employee' : 'Edit employee'}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {mode === 'create'
              ? 'Create a new employee record.'
              : `Edit details for ${initial?.user.firstName} ${initial?.user.lastName}.`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={handleCancel} disabled={saving}>
            Cancel
          </Button>
          <Button variant="solid" onClick={handleSubmit} disabled={saving}>
            {saving ? 'Saving…' : mode === 'create' ? 'Create employee' : 'Save changes'}
          </Button>
        </div>
      </div>

      {submitError && (
        <div className="rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger" role="alert">
          {submitError}
        </div>
      )}

      <Tabs
        items={TABS.map((t) => ({ ...t, content: sectionContent[t.id] }))}
        defaultTab="personal"
        onChange={setActiveTab}
      />

      <Card className="mt-6 border-dashed">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl bg-muted/30 p-3 text-center">
            <p className="text-xs text-muted-foreground">Department</p>
            <p className="mt-1 text-sm font-semibold text-foreground">{form.department || '—'}</p>
          </div>
          <div className="rounded-xl bg-muted/30 p-3 text-center">
            <p className="text-xs text-muted-foreground">Designation</p>
            <p className="mt-1 text-sm font-semibold text-foreground">{form.designation || '—'}</p>
          </div>
          <div className="rounded-xl bg-muted/30 p-3 text-center">
            <p className="text-xs text-muted-foreground">Employment type</p>
            <p className="mt-1 text-sm font-semibold text-foreground">{form.employmentType?.toLowerCase().replace(/_/g, ' ')}</p>
          </div>
          <div className="rounded-xl bg-muted/30 p-3 text-center">
            <p className="text-xs text-muted-foreground">Status</p>
            <Badge variant={form.employmentStatus === 'ACTIVE' ? 'success' : 'default'}>{form.employmentStatus?.replace(/_/g, ' ') ?? '—'}</Badge>
          </div>
        </div>
      </Card>
    </div>
  );
}

