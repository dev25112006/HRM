/**
 * EMPLOYEE STORE — in-memory client-side store backed by mock data.
 *
 * Provides CRUD and query operations used by the employee management module.
 * No backend API is called. Simulated network delay is applied so loading and
 * empty states can be verified. Mutations operate on a client-side copy and
 * are reset on page reload; nothing is persisted to a backend.
 */

import {
  MOCK_EMPLOYEES,
  EMPLOYEE_REFERENCE_DATA,
  type Employee,
  type DepartmentOption,
  type DesignationOption,
  type LocationOption,
} from '@/lib/employeeMockData';

const SIMULATED_DELAY_MS = 400;

export type EmployeeSortKey =
  | 'employeeId'
  | 'firstName'
  | 'lastName'
  | 'email'
  | 'department'
  | 'designation'
  | 'employmentType'
  | 'employmentStatus'
  | 'joiningDate';

function delay(ms: number = SIMULATED_DELAY_MS): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

let employees: Employee[] = deepClone(MOCK_EMPLOYEES);

function nextEmployeeId(): string {
  const max = employees.reduce(
    (maxId, emp) => Math.max(maxId, Number(emp.id.replace('emp-', '')) || 0),
    0
  );
  return `emp-${max + 1}`;
}

function nextEmployeeNumber(): string {
  const max = employees.reduce(
    (maxNum, emp) => {
      const match = emp.employeeId.match(/EMP-(\d+)/);
      return Math.max(maxNum, match ? Number(match[1]) : 0);
    },
    0
  );
  return `EMP-${String(max + 1).padStart(4, '0')}`;
}

export interface EmployeeQuery {
  search?: string;
  department?: string;
  designation?: string;
  employmentType?: string;
  employmentStatus?: string;
  sortBy?: EmployeeSortKey;
  sortDir?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

export interface EmployeePageResult {
  data: Employee[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface CreateEmployeeInput {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dateOfBirth: string | null;
  gender: string | null;
  avatarUrl: string | null;
  department: string;
  designation: string;
  employmentType: string;
  employmentStatus: string;
  joiningDate: string;
  workLocation: string;
  manager: string | null;
  address: {
    street: string;
    city: string;
    state: string;
    country: string;
    postalCode: string;
  };
  emergencyContact: {
    name: string;
    relationship: string;
    phone: string;
  };
  skills: string[];
  notes: string | null;
}

export interface UpdateEmployeeInput
  extends Omit<Partial<CreateEmployeeInput>, 'gender' | 'employmentType' | 'employmentStatus'> {
  id: string;
  gender?: Employee['gender'];
  employmentType?: Employee['employmentType'];
  employmentStatus?: Employee['employmentStatus'];
}

export function queryEmployees(query: EmployeeQuery = {}): Promise<EmployeePageResult> {
  return delay().then(() => {
    const {
      search,
      department,
      designation,
      employmentType,
      employmentStatus,
      sortBy = 'joiningDate',
      sortDir = 'desc',
      page = 1,
      pageSize = 10,
    } = query;

    const term = (search ?? '').trim().toLowerCase();

    let result = employees.filter((emp) => {
      if (term) {
        const haystack = [
          emp.employeeId,
          emp.firstName,
          emp.lastName,
          emp.email,
          emp.department,
          emp.designation,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(term)) return false;
      }
      if (department && emp.department !== department) return false;
      if (designation && emp.designation !== designation) return false;
      if (employmentType && emp.employmentType !== employmentType) return false;
      if (employmentStatus && emp.employmentStatus !== employmentStatus) return false;
      return true;
    });

    result = [...result].sort((a, b) => {
      const av = a[sortBy] ?? '';
      const bv = b[sortBy] ?? '';
      const comparison = String(av).localeCompare(String(bv), undefined, {
        numeric: true,
        sensitivity: 'base',
      });
      return sortDir === 'desc' ? -comparison : comparison;
    });

    const total = result.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.max(1, Math.min(page, totalPages));
    const start = (safePage - 1) * pageSize;
    const data = result.slice(start, start + pageSize);

    return {
      data,
      meta: { page: safePage, pageSize, total, totalPages },
    };
  });
}

export function getEmployee(id: string): Promise<Employee | null> {
  return delay().then(() => {
    const emp = employees.find((e) => e.id === id);
    return emp ?? null;
  });
}

export function createEmployee(input: CreateEmployeeInput): Promise<Employee> {
  return delay().then(() => {
    const now = new Date().toISOString();
    const employee: Employee = {
      id: nextEmployeeId(),
      employeeId: nextEmployeeNumber(),
      ...input,
      gender: input.gender as Employee['gender'],
      employmentType: input.employmentType as Employee['employmentType'],
      employmentStatus: input.employmentStatus as Employee['employmentStatus'],
      documents: [],
      activities: [],
      createdAt: now,
      updatedAt: now,
    };
    employees.push(employee);
    return deepClone(employee);
  });
}

export function updateEmployee(input: UpdateEmployeeInput): Promise<Employee> {
  return delay().then(() => {
    const index = employees.findIndex((e) => e.id === input.id);
    const employee = employees[index];
    if (!employee) throw new Error('Employee not found');
    const now = new Date().toISOString();
    const updated: Employee = {
      ...employee,
      ...input,
      updatedAt: now,
    };
    employees[index] = updated;
    return deepClone(updated);
  });
}

export function updateEmployeeStatus(
  id: string,
  status: Employee['employmentStatus']
): Promise<Employee> {
  return delay().then(() => {
    const index = employees.findIndex((e) => e.id === id);
    const employee = employees[index];
    if (!employee) throw new Error('Employee not found');
    const now = new Date().toISOString();
    const updated: Employee = {
      ...employee,
      employmentStatus: status,
      updatedAt: now,
    };
    employees[index] = updated;
    return deepClone(updated);
  });
}

export function deleteEmployee(id: string): Promise<void> {
  return delay().then(() => {
    const index = employees.findIndex((e) => e.id === id);
    if (index === -1) throw new Error('Employee not found');
    employees.splice(index, 1);
  });
}

export function getDepartments(): Promise<DepartmentOption[]> {
  return delay(150).then(() => deepClone(EMPLOYEE_REFERENCE_DATA.departments));
}

export function getDesignations(): Promise<DesignationOption[]> {
  return delay(150).then(() => deepClone(EMPLOYEE_REFERENCE_DATA.designations));
}

export function getLocations(): Promise<LocationOption[]> {
  return delay(150).then(() => deepClone(EMPLOYEE_REFERENCE_DATA.locations));
}

export function resetStore(): void {
  employees = deepClone(MOCK_EMPLOYEES);
}
