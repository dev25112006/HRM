/**
 * MOCK DATA — clearly identified, used for frontend layout verification only.
 *
 * These values are hard-coded fixtures and do NOT come from the database or
 * any backend API. Do not treat them as real HRM records.
 */
export interface MockEmployee {
  id: string;
  name: string;
  email: string;
  department: string;
  status: 'present' | 'absent' | 'late' | 'on-leave';
}

export interface MockDepartment {
  id: string;
  name: string;
  employeeCount: number;
  capacity: number;
  trend: 'up' | 'down' | 'neutral';
}

export interface MockActivity {
  id: string;
  user: string;
  action: string;
  entity: string;
  time: string;
  type: 'check-in' | 'leave-request' | 'approval' | 'update' | 'system';
}

export const MOCK_DASHBOARD = {
  totalEmployees: 245,
  presentToday: 231,
  absentToday: 8,
  onLeave: 14,
  pendingApprovals: 12,
  pendingLeaveRequests: 12,
  monthlyPayroll: '₹48,50,000',
  attendanceRate: 94,
} as const;

export const MOCK_ATTENDANCE_TREND = [
  { day: 'Mon', present: 82, absent: 12, late: 6 },
  { day: 'Tue', present: 85, absent: 10, late: 5 },
  { day: 'Wed', present: 88, absent: 8, late: 4 },
  { day: 'Thu', present: 84, absent: 11, late: 5 },
  { day: 'Fri', present: 79, absent: 15, late: 6 },
] as const;

export const MOCK_DEPARTMENTS: MockDepartment[] = [
  { id: 'eng', name: 'Engineering', employeeCount: 342, capacity: 360, trend: 'up' },
  { id: 'sales', name: 'Sales', employeeCount: 218, capacity: 240, trend: 'neutral' },
  { id: 'hr', name: 'Human Resources', employeeCount: 94, capacity: 100, trend: 'up' },
  { id: 'mkt', name: 'Marketing', employeeCount: 126, capacity: 140, trend: 'down' },
  { id: 'fin', name: 'Finance', employeeCount: 88, capacity: 95, trend: 'neutral' },
  { id: 'ops', name: 'Operations', employeeCount: 156, capacity: 160, trend: 'up' },
] as const;

export const MOCK_ACTIVITIES: MockActivity[] = [
  {
    id: 'a1',
    user: 'Sarah Chen',
    action: 'Checked in',
    entity: 'Head Office',
    time: '8:14 AM',
    type: 'check-in',
  },
  {
    id: 'a2',
    user: 'Marcus Reed',
    action: 'Submitted leave request',
    entity: 'Annual leave',
    time: '9:02 AM',
    type: 'leave-request',
  },
  {
    id: 'a3',
    user: 'Priya Nair',
    action: 'Approved timesheet',
    entity: 'Week ending Oct 18',
    time: '9:45 AM',
    type: 'approval',
  },
  {
    id: 'a4',
    user: 'David Okonkwo',
    action: 'Updated profile',
    entity: 'Emergency contact',
    time: '10:12 AM',
    type: 'update',
  },
  {
    id: 'a5',
    user: 'System',
    action: 'Payroll run completed',
    entity: 'October cycle',
    time: '11:00 AM',
    type: 'system',
  },
] as const;


export interface MockApproval {
  id: string;
  employee: string;
  requestType: string;
  submittedDate: string;
  status: 'pending' | 'approved' | 'rejected';
}

export const MOCK_APPROVALS: MockApproval[] = [
  { id: 'ap1', employee: 'Ananya Sharma', requestType: 'Annual leave', submittedDate: 'Oct 22, 2026', status: 'pending' },
  { id: 'ap2', employee: 'Rahul Mehta', requestType: 'Sick leave', submittedDate: 'Oct 21, 2026', status: 'pending' },
  { id: 'ap3', employee: 'Priya Nair', requestType: 'Expense reimbursement', submittedDate: 'Oct 20, 2026', status: 'pending' },
  { id: 'ap4', employee: 'David Okonkwo', requestType: 'Remote work request', submittedDate: 'Oct 19, 2026', status: 'pending' },
  { id: 'ap5', employee: 'Marcus Reed', requestType: 'Overtime approval', submittedDate: 'Oct 18, 2026', status: 'pending' },
];

export interface MockEvent {
  id: string;
  title: string;
  date: string;
  type: 'birthday' | 'anniversary' | 'holiday';
  person?: string;
}

export const MOCK_EVENTS: MockEvent[] = [
  { id: 'e1', title: 'Birthday', date: 'Oct 24', type: 'birthday', person: 'Sarah Chen' },
  { id: 'e2', title: 'Work anniversary (3 yrs)', date: 'Oct 26', type: 'anniversary', person: 'Marcus Reed' },
  { id: 'e3', title: 'Diwali (Office holiday)', date: 'Oct 28', type: 'holiday' },
  { id: 'e4', title: 'Birthday', date: 'Oct 30', type: 'birthday', person: 'Priya Nair' },
  { id: 'e5', title: 'Work anniversary (1 yr)', date: 'Nov 2', type: 'anniversary', person: 'Ananya Sharma' },
];

export const MOCK_EMPLOYMENT_STATUS = [
  { label: 'Full-time', value: 188, color: 'bg-primary' },
  { label: 'Contract', value: 32, color: 'bg-warning' },
  { label: 'Part-time', value: 15, color: 'bg-success' },
  { label: 'Intern', value: 10, color: 'bg-muted-foreground' },
] as const;

export const MOCK_AI_INSIGHTS = [
  { id: 'i1', title: 'Attendance dipped on Fridays', description: 'Friday attendance is 6% below the weekly average. Consider flexible scheduling or wellness check-ins.', severity: 'warning' },
  { id: 'i2', title: 'Engineering nearing capacity', description: 'Engineering is at 95% of headcount capacity. Plan hiring or redistribute workload.', severity: 'info' },
  { id: 'i3', title: '12 pending approvals', description: 'Leave and expense requests are awaiting review. Average wait time is 2.3 days.', severity: 'warning' },
  { id: 'i4', title: 'Marketing headcount declining', description: 'Marketing headcount trended down this quarter. Review retention and recruitment pipeline.', severity: 'danger' },
] as const;

export const MOCK_PAYROLL = {
  totalEmployees: 128,
  totalPayroll: 475200,
  pendingPayroll: 18500,
  currentPeriod: 'October 2026',
  startDate: '2026-10-01',
  endDate: '2026-10-31',
  breakdown: [
    { category: 'Base Salary', amount: 380000 },
    { category: 'Bonuses', amount: 55200 },
    { category: 'Overtime', amount: 24000 },
    { category: 'Allowances', amount: 16000 }
  ],
  deductions: [
    { category: 'Federal Tax', amount: 45000 },
    { category: 'State Tax', amount: 18000 },
    { category: 'Social Security', amount: 15600 },
    { category: 'Health Insurance', amount: 12000 }
  ],
  employees: [
    { id: 'e1', name: 'John Smith', position: 'Software Engineer', salary: 120000 },
    { id: 'e2', name: 'Jane Doe', position: 'Product Manager', salary: 135000 },
    { id: 'e3', name: 'Bob Wilson', position: 'Designer', salary: 95000 },
    { id: 'e4', name: 'Mike Johnson', position: 'Data Analyst', salary: 85000 },
    { id: 'e7', name: 'Emily Chen', position: 'UX Designer', salary: 98000 },
    { id: 'e8', name: 'David Lee', position: 'Frontend Developer', salary: 105000 },
    { id: 'e9', name: 'Maria Garcia', position: 'Backend Developer', salary: 118000 },
    { id: 'e10', name: 'Alex Rodriguez', position: 'Product Designer', salary: 98000 },
    { id: 'e11', name: 'Chris Martin', position: 'Systems Architect', salary: 145000 },
    { id: 'e11', name: 'Lisa Kim', position: 'Technical Writer', salary: 75000 },
    { id: 'e12', name: 'Kevin Park', position: 'Site Reliability Engineer', salary: 135000 },
    { id: 'e15', name: 'Amy Thompson', position: 'Marketing Manager', salary: 95000 },
    { id: 'e13', name: "Ryan O'Connor", position: 'Customer Success', salary: 85000 }
  ]
} as const;
