import { apiFetch } from '@/lib/http';

export type EmploymentStatus = 'ACTIVE' | 'LEAVE_WITHOUT_PAY' | 'TERMINATED' | 'RESIGNED' | 'RETIRED';
export type EmploymentType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERN' | 'SEASONAL';

export interface EmployeeUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  avatarUrl?: string | null;
}

export interface EmployeeDepartment {
  id: string;
  name: string;
}

export interface EmployeeDesignation {
  id: string;
  name: string;
}

export interface EmployeeBranch {
  id: string;
  name: string;
}

export interface Employee {
  id: string;
  employeeId: string;
  organizationId: string;
  userId: string;
  user: EmployeeUser;
  branchId?: string | null;
  branch?: EmployeeBranch | null;
  departmentId?: string | null;
  department?: EmployeeDepartment | null;
  designationId?: string | null;
  designation?: EmployeeDesignation | null;
  hireDate: string;
  employmentType: EmploymentType;
  employmentStatus: EmploymentStatus;
  managerId?: string | null;
  manager?: { id: string; employeeId: string; user?: { firstName: string; lastName: string } } | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  nationality?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeListResponse {
  data: Employee[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface EmployeeStats {
  total: number;
  active: number;
  onLeave: number;
  newJoiners: number;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await apiFetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      message = body?.message ?? body?.error ?? message;
    } catch {
      // ignore
    }
    throw new Error(Array.isArray(message) ? message.join(', ') : message);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export async function fetchEmployees(params: Record<string, string | number | undefined>): Promise<EmployeeListResponse> {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '' && value !== null) search.set(key, String(value));
  });
  return request<EmployeeListResponse>(`/employees?${search.toString()}`);
}

export async function fetchEmployee(id: string): Promise<Employee> {
  return request<Employee>(`/employees/${id}`);
}

export async function fetchEmployeeStats(): Promise<EmployeeStats> {
  return request<EmployeeStats>('/employees/stats');
}

export async function fetchDepartments(): Promise<{ id: string; name: string }[]> {
  return request<{ id: string; name: string }[]>('/employees/departments');
}

export async function fetchBranches(): Promise<{ id: string; name: string }[]> {
  return request<{ id: string; name: string }[]>('/employees/branches');
}

export async function fetchDesignations(): Promise<{ id: string; name: string }[]> {
  return request<{ id: string; name: string }[]>('/employees/designations');
}

export async function createEmployee(payload: Record<string, unknown>): Promise<Employee> {
  return request<Employee>('/employees', { method: 'POST', body: JSON.stringify(payload) });
}

export async function updateEmployee(id: string, payload: Record<string, unknown>): Promise<Employee> {
  return request<Employee>(`/employees/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
}

export async function updateEmployeeStatus(id: string, status: EmploymentStatus): Promise<Employee> {
  return request<Employee>(`/employees/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
}
