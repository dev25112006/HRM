import { apiFetch } from '@/lib/http';

export type AttendanceStatus = 'PRESENT' | 'LATE' | 'ABSENT' | 'ON_LEAVE' | 'HALF_DAY' | 'EARLY_LEAVE';

export interface AttendanceRecord {
  id: string;
  organizationId: string;
  employeeProfileId: string;
  shiftId?: string | null;
  date: string;
  checkInAt?: string | null;
  checkOutAt?: string | null;
  status: AttendanceStatus;
  lateMinutes: number;
  source: string;
  notes?: string | null;
  employeeProfile?: {
    id: string;
    user?: { firstName: string; lastName: string; email: string };
    department?: { id: string; name: string } | null;
  };
  shift?: { id: string; name: string; startTime: string; endTime: string } | null;
}

export interface AttendanceSummary {
  date: string;
  totalEmployees: number;
  totalRecords: number;
  present: number;
  late: number;
  absent: number;
  onLeave: number;
  halfDay: number;
  earlyLeave: number;
  notCheckedIn: number;
}

export interface Shift {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  crossesMidnight: boolean;
  gracePeriodMinutes: number;
  breakMinutes: number;
  workdays: number[];
  isActive: boolean;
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

export async function fetchAttendance(params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '' && value !== null) search.set(key, String(value));
  });
  return request<{ data: AttendanceRecord[]; meta: { page: number; pageSize: number; total: number; totalPages: number } }>(`/attendance?${search.toString()}`);
}

export async function fetchAttendanceSummary(date?: string) {
  const query = date ? `?date=${encodeURIComponent(date)}` : '';
  return request<AttendanceSummary>(`/attendance/summary${query}`);
}

export async function checkIn(payload: { employeeId?: string; source?: string; notes?: string; date?: string }) {
  return request<AttendanceRecord>('/attendance/check-in', { method: 'POST', body: JSON.stringify(payload) });
}

export async function checkOut(payload: { employeeId?: string; notes?: string }) {
  return request<AttendanceRecord>('/attendance/check-out', { method: 'POST', body: JSON.stringify(payload) });
}

export async function updateAttendance(id: string, payload: { status?: AttendanceStatus; checkInAt?: string; checkOutAt?: string; notes?: string; reason: string }) {
  return request<AttendanceRecord>(`/attendance/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
}

export async function fetchShifts() {
  return request<Shift[]>('/attendance/shifts');
}

export async function createShift(payload: Partial<Shift>) {
  return request<Shift>('/attendance/shifts', { method: 'POST', body: JSON.stringify(payload) });
}

export async function assignShift(payload: { employeeId: string; shiftId: string; effectiveFrom: string; effectiveTo?: string }) {
  return request<unknown>('/attendance/shift-assignments', { method: 'POST', body: JSON.stringify(payload) });
}
