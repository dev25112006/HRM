/**
 * EMPLOYEE MOCK DATA — frontend fixtures only.
 *
 * Hard-coded fixtures for layout verification and client-side demo
 * interactions. They do NOT come from the database or any backend API.
 */

export type EmploymentStatus = 'ACTIVE' | 'LEAVE_WITHOUT_PAY' | 'TERMINATED' | 'RESIGNED' | 'RETIRED';
export type EmploymentType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERN' | 'SEASONAL';
export type Gender = 'MALE' | 'FEMALE' | 'OTHER' | 'PREFER_NOT_TO_SAY';
export type DocumentCategory = 'contract' | 'id-proof' | 'tax' | 'bank' | 'certificate' | 'other';
export type ActivityType = 'check-in' | 'leave-request' | 'approval' | 'update' | 'system' | 'profile';

export interface EmployeeAddress {
  street: string; city: string; state: string; country: string; postalCode: string;
}
export interface EmployeeEmergencyContact {
  name: string; relationship: string; phone: string;
}
export interface EmployeeDocument {
  id: string; name: string; category: DocumentCategory; fileName: string;
  fileType: string; fileSize: number; uploadedAt: string; url: string | null;
}
export interface EmployeeActivity {
  id: string; action: string; entity: string; time: string; timestamp: string;
  type: ActivityType; actor: string;
}
export interface Employee {
  id: string; employeeId: string; firstName: string; lastName: string; email: string;
  phone: string; dateOfBirth: string | null; gender: Gender | null; avatarUrl: string | null;
  department: string; designation: string; employmentType: EmploymentType;
  employmentStatus: EmploymentStatus; joiningDate: string; workLocation: string;
  manager: string | null; address: EmployeeAddress; emergencyContact: EmployeeEmergencyContact;
  skills: string[]; notes: string | null; documents: EmployeeDocument[];
  activities: EmployeeActivity[]; createdAt: string; updatedAt: string;
}
export interface DepartmentOption { id: string; name: string; }
export interface DesignationOption { id: string; name: string; department: string; }
export interface LocationOption { id: string; name: string; }
export interface ReferenceData {
  departments: DepartmentOption[]; designations: DesignationOption[];
  locations: LocationOption[]; managers: { id: string; name: string }[];
  skills: string[]; documentCategories: { id: DocumentCategory; label: string }[];
}

export const DEPARTMENTS: DepartmentOption[] = [
  { id: 'dep-1', name: 'Engineering' }, { id: 'dep-2', name: 'Human Resources' },
  { id: 'dep-3', name: 'Sales' }, { id: 'dep-4', name: 'Marketing' },
  { id: 'dep-5', name: 'Finance' }, { id: 'dep-6', name: 'Operations' },
  { id: 'dep-7', name: 'Product' }, { id: 'dep-8', name: 'Design' },
  { id: 'dep-9', name: 'Customer Support' }, { id: 'dep-10', name: 'Legal' },
];

export const DESIGNATIONS: DesignationOption[] = [
  { id: 'des-1', name: 'Software Engineer', department: 'Engineering' },
  { id: 'des-2', name: 'Senior Software Engineer', department: 'Engineering' },
  { id: 'des-3', name: 'Engineering Manager', department: 'Engineering' },
  { id: 'des-4', name: 'Head of Engineering', department: 'Engineering' },
  { id: 'des-5', name: 'HR Business Partner', department: 'Human Resources' },
  { id: 'des-6', name: 'HR Manager', department: 'Human Resources' },
  { id: 'des-7', name: 'Recruiter', department: 'Human Resources' },
  { id: 'des-8', name: 'Sales Representative', department: 'Sales' },
  { id: 'des-9', name: 'Senior Sales Representative', department: 'Sales' },
  { id: 'des-10', name: 'Regional Sales Manager', department: 'Sales' },
  { id: 'des-11', name: 'Marketing Specialist', department: 'Marketing' },
  { id: 'des-12', name: 'Marketing Manager', department: 'Marketing' },
  { id: 'des-13', name: 'Finance Analyst', department: 'Finance' },
  { id: 'des-14', name: 'Finance Manager', department: 'Finance' },
  { id: 'des-15', name: 'Operations Coordinator', department: 'Operations' },
  { id: 'des-16', name: 'Operations Manager', department: 'Operations' },
  { id: 'des-17', name: 'Product Manager', department: 'Product' },
  { id: 'des-18', name: 'Product Designer', department: 'Design' },
  { id: 'des-19', name: 'Support Specialist', department: 'Customer Support' },
  { id: 'des-20', name: 'Legal Counsel', department: 'Legal' },
];

export const LOCATIONS: LocationOption[] = [
  { id: 'loc-1', name: 'New York' }, { id: 'loc-2', name: 'London' },
  { id: 'loc-3', name: 'Toronto' }, { id: 'loc-4', name: 'Bangalore' },
  { id: 'loc-5', name: 'Berlin' }, { id: 'loc-6', name: 'Sydney' },
  { id: 'loc-7', name: 'Remote' },
];

export const MANAGERS: { id: string; name: string }[] = [
  { id: 'mgr-1', name: 'Sarah Chen' }, { id: 'mgr-2', name: 'Marcus Reed' },
  { id: 'mgr-3', name: 'Priya Nair' }, { id: 'mgr-4', name: 'David Okonkwo' },
  { id: 'mgr-5', name: 'Ananya Sharma' },
];

export const SKILLS = [
  'TypeScript', 'React', 'Node.js', 'Python', 'Go', 'AWS', 'Docker', 'Kubernetes',
  'SQL', 'PostgreSQL', 'GraphQL', 'Redis', 'Figma', 'Tailwind CSS', 'Next.js',
  'Project Management', 'Recruitment', 'Payroll', 'Financial Analysis',
  'Employee Relations',
];

export const DOCUMENT_CATEGORIES: { id: DocumentCategory; label: string }[] = [
  { id: 'contract', label: 'Employment Contract' },
  { id: 'id-proof', label: 'Identity Proof' },
  { id: 'tax', label: 'Tax Document' },
  { id: 'bank', label: 'Bank Details' },
  { id: 'certificate', label: 'Certificate' },
  { id: 'other', label: 'Other' },
];

export const EMPLOYEE_REFERENCE_DATA: ReferenceData = {
  departments: DEPARTMENTS, designations: DESIGNATIONS, locations: LOCATIONS,
  managers: MANAGERS, skills: SKILLS, documentCategories: DOCUMENT_CATEGORIES,
};

export const EMPLOYMENT_TYPES: { id: EmploymentType; label: string }[] = [
  { id: 'FULL_TIME', label: 'Full-time' }, { id: 'PART_TIME', label: 'Part-time' },
  { id: 'CONTRACT', label: 'Contract' }, { id: 'INTERN', label: 'Intern' },
  { id: 'SEASONAL', label: 'Seasonal' },
];

export const EMPLOYMENT_STATUSES: { id: EmploymentStatus; label: string }[] = [
  { id: 'ACTIVE', label: 'Active' },
  { id: 'LEAVE_WITHOUT_PAY', label: 'On Leave (Without Pay)' },
  { id: 'TERMINATED', label: 'Terminated' }, { id: 'RESIGNED', label: 'Resigned' },
  { id: 'RETIRED', label: 'Retired' },
];

export const GENDERS: { id: Gender; label: string }[] = [
  { id: 'MALE', label: 'Male' }, { id: 'FEMALE', label: 'Female' },
  { id: 'OTHER', label: 'Other' },
  { id: 'PREFER_NOT_TO_SAY', label: 'Prefer not to say' },
];

const today = new Date();
const daysAgo = (n: number) => {
  const d = new Date(today);
  d.setDate(d.getDate() - n);
  return d;
};

export const MOCK_EMPLOYEES: Employee[] = [
  {
    id: 'emp-1', employeeId: 'EMP-0001', firstName: 'Sarah', lastName: 'Chen',
    email: 'sarah.chen@acmecorp.com', phone: '+1 212-555-0142', dateOfBirth: '1987-04-18',
    gender: 'FEMALE', avatarUrl: null, department: 'Engineering',
    designation: 'Head of Engineering', employmentType: 'FULL_TIME',
    employmentStatus: 'ACTIVE', joiningDate: '2020-02-10', workLocation: 'New York',
    manager: null,
    address: { street: '221B Baker Street', city: 'New York', state: 'NY', country: 'United States', postalCode: '10001' },
    emergencyContact: { name: 'Michael Chen', relationship: 'Spouse', phone: '+1 212-555-0199' },
    skills: ['TypeScript', 'React', 'Node.js', 'AWS', 'Project Management'],
    notes: 'Leads the engineering organization.',
    documents: [{ id: 'doc-1', name: 'Employment Contract', category: 'contract', fileName: 'sarah-chen-contract.pdf', fileType: 'application/pdf', fileSize: 342500, uploadedAt: '2020-02-10T09:00:00Z', url: 'https://example.com/files/sarah-chen-contract.pdf' }],
    activities: [
      { id: 'act-1', action: 'Updated profile', entity: 'Emergency contact', time: '2 hours ago', timestamp: daysAgo(0).toISOString(), type: 'update', actor: 'Sarah Chen' },
      { id: 'act-2', action: 'Approved leave request', entity: 'Annual leave - Marcus Reed', time: '1 day ago', timestamp: daysAgo(1).toISOString(), type: 'approval', actor: 'Sarah Chen' },
    ],
    createdAt: '2020-02-10T09:00:00Z', updatedAt: daysAgo(0).toISOString(),
  },
  {
    id: 'emp-2', employeeId: 'EMP-0002', firstName: 'Marcus', lastName: 'Reed',
    email: 'marcus.reed@acmecorp.com', phone: '+1 212-555-0177', dateOfBirth: '1990-09-22',
    gender: 'MALE', avatarUrl: null, department: 'Engineering',
    designation: 'Engineering Manager', employmentType: 'FULL_TIME',
    employmentStatus: 'ACTIVE', joiningDate: '2021-06-15', workLocation: 'New York',
    manager: 'Sarah Chen',
    address: { street: '350 5th Avenue', city: 'New York', state: 'NY', country: 'United States', postalCode: '10118' },
    emergencyContact: { name: 'Linda Reed', relationship: 'Sister', phone: '+1 212-555-0133' },
    skills: ['TypeScript', 'React', 'Go', 'PostgreSQL', 'Kubernetes'],
    notes: 'Manages the platform engineering squad.',
    documents: [],
    activities: [
      { id: 'act-3', action: 'Checked in', entity: 'Head Office', time: '8:14 AM', timestamp: daysAgo(0).toISOString(), type: 'check-in', actor: 'Marcus Reed' },
      { id: 'act-4', action: 'Submitted timesheet', entity: 'Week ending Oct 31', time: 'Yesterday', timestamp: daysAgo(1).toISOString(), type: 'update', actor: 'Marcus Reed' },
    ],
    createdAt: '2021-06-15T09:00:00Z', updatedAt: daysAgo(1).toISOString(),
  },
  {
    id: 'emp-3', employeeId: 'EMP-0003', firstName: 'Priya', lastName: 'Nair',
    email: 'priya.nair@acmecorp.com', phone: '+91 80-555-0142', dateOfBirth: '1992-12-05',
    gender: 'FEMALE', avatarUrl: null, department: 'Human Resources',
    designation: 'HR Manager', employmentType: 'FULL_TIME', employmentStatus: 'ACTIVE',
    joiningDate: '2019-08-20', workLocation: 'Bangalore', manager: null,
    address: { street: '124 Residency Road', city: 'Bangalore', state: 'KA', country: 'India', postalCode: '560025' },
    emergencyContact: { name: 'Rajesh Nair', relationship: 'Spouse', phone: '+91 80-555-0198' },
    skills: ['Employee Relations', 'Recruitment', 'Payroll', 'HR Policy'],
    notes: 'Owns people operations and compliance for the India office.',
    documents: [{ id: 'doc-3', name: 'Employment Contract', category: 'contract', fileName: 'priya-nair-contract.pdf', fileType: 'application/pdf', fileSize: 298400, uploadedAt: '2019-08-20T10:15:00Z', url: null }],
    activities: [{ id: 'act-5', action: 'Approved timesheet', entity: 'Week ending Oct 25', time: '3 hours ago', timestamp: daysAgo(0).toISOString(), type: 'approval', actor: 'Priya Nair' }],
    createdAt: '2019-08-20T10:15:00Z', updatedAt: daysAgo(0).toISOString(),
  },
  {
    id: 'emp-4', employeeId: 'EMP-0004', firstName: 'David', lastName: 'Okonkwo',
    email: 'david.okonkwo@acmecorp.com', phone: '+44 20-555-0142', dateOfBirth: '1985-07-30',
    gender: 'MALE', avatarUrl: null, department: 'Sales',
    designation: 'Regional Sales Manager', employmentType: 'FULL_TIME', employmentStatus: 'ACTIVE',
    joiningDate: '2018-03-05', workLocation: 'London', manager: null,
    address: { street: '10 Downing Street', city: 'London', state: 'England', country: 'United Kingdom', postalCode: 'SW1A 2AA' },
    emergencyContact: { name: 'Grace Okonkwo', relationship: 'Spouse', phone: '+44 20-555-0191' },
    skills: ['Sales', 'Negotiation', 'Account Management', 'CRM'],
    notes: 'Leads EMEA sales team.',
    documents: [],
    activities: [{ id: 'act-6', action: 'Closed deal', entity: 'Acme Widgets Ltd', time: '5 hours ago', timestamp: daysAgo(0).toISOString(), type: 'update', actor: 'David Okonkwo' }],
    createdAt: '2018-03-05T09:00:00Z', updatedAt: daysAgo(0).toISOString(),
  },
  {
    id: 'emp-5', employeeId: 'EMP-0005', firstName: 'Ananya', lastName: 'Sharma',
    email: 'ananya.sharma@acmecorp.com', phone: '+1 415-555-0142', dateOfBirth: '1994-01-14',
    gender: 'FEMALE', avatarUrl: null, department: 'Marketing',
    designation: 'Marketing Manager', employmentType: 'FULL_TIME', employmentStatus: 'ACTIVE',
    joiningDate: '2022-01-10', workLocation: 'Remote', manager: null,
    address: { street: '742 Evergreen Terrace', city: 'San Francisco', state: 'CA', country: 'United States', postalCode: '94102' },
    emergencyContact: { name: 'Vikram Sharma', relationship: 'Brother', phone: '+1 415-555-0188' },
    skills: ['Content Strategy', 'SEO', 'Social Media', 'Figma', 'Analytics'],
    notes: 'Runs brand and demand generation campaigns.',
    documents: [],
    activities: [{ id: 'act-7', action: 'Submitted leave request', entity: 'Sick leave', time: 'Yesterday', timestamp: daysAgo(1).toISOString(), type: 'leave-request', actor: 'Ananya Sharma' }],
    createdAt: '2022-01-10T09:00:00Z', updatedAt: daysAgo(1).toISOString(),
  },
  {
    id: 'emp-6', employeeId: 'EMP-0006', firstName: 'James', lastName: 'Wilson',
    email: 'james.wilson@acmecorp.com', phone: '+1 312-555-0142', dateOfBirth: '1991-05-08',
    gender: 'MALE', avatarUrl: null, department: 'Finance',
    designation: 'Finance Analyst', employmentType: 'FULL_TIME', employmentStatus: 'ACTIVE',
    joiningDate: '2022-11-14', workLocation: 'Chicago', manager: 'Sarah Chen',
    address: { street: '200 W Madison St', city: 'Chicago', state: 'IL', country: 'United States', postalCode: '60606' },
    emergencyContact: { name: 'Carol Wilson', relationship: 'Mother', phone: '+1 312-555-0155' },
    skills: ['Financial Analysis', 'Excel', 'SQL', 'Budgeting'],
    notes: 'Supports monthly close and payroll reconciliation.',
    documents: [{ id: 'doc-4', name: 'Tax Document', category: 'tax', fileName: 'james-wilson-w2.pdf', fileType: 'application/pdf', fileSize: 412300, uploadedAt: '2023-02-01T14:20:00Z', url: null }],
    activities: [{ id: 'act-8', action: 'Updated profile', entity: 'Bank details', time: '2 days ago', timestamp: daysAgo(2).toISOString(), type: 'update', actor: 'James Wilson' }],
    createdAt: '2022-11-14T09:00:00Z', updatedAt: daysAgo(2).toISOString(),
  },
  {
    id: 'emp-7', employeeId: 'EMP-0007', firstName: 'Elena', lastName: 'Rossi',
    email: 'elena.rossi@acmecorp.com', phone: '+49 30-555-0142', dateOfBirth: '1993-11-12',
    gender: 'FEMALE', avatarUrl: null, department: 'Product',
    designation: 'Product Manager', employmentType: 'FULL_TIME', employmentStatus: 'ACTIVE',
    joiningDate: '2023-04-22', workLocation: 'Berlin', manager: 'Sarah Chen',
    address: { street: 'Unter den Linden 45', city: 'Berlin', state: 'BE', country: 'Germany', postalCode: '10117' },
    emergencyContact: { name: 'Luca Rossi', relationship: 'Brother', phone: '+49 30-555-0166' },
    skills: ['Product Management', 'Roadmap Planning', 'User Research', 'Analytics'],
    notes: 'Owns the employee self-service product line.',
    documents: [],
    activities: [{ id: 'act-9', action: 'Submitted timesheet', entity: 'Week ending Oct 31', time: 'Yesterday', timestamp: daysAgo(1).toISOString(), type: 'update', actor: 'Elena Rossi' }],
    createdAt: '2023-04-22T09:00:00Z', updatedAt: daysAgo(1).toISOString(),
  },
  {
    id: 'emp-8', employeeId: 'EMP-0008', firstName: 'Kenji', lastName: 'Tanaka',
    email: 'kenji.tanaka@acmecorp.com', phone: '+81 3-555-0142', dateOfBirth: '1996-03-17',
    gender: 'MALE', avatarUrl: null, department: 'Design',
    designation: 'Product Designer', employmentType: 'CONTRACT', employmentStatus: 'ACTIVE',
    joiningDate: '2024-02-01', workLocation: 'Tokyo', manager: 'Elena Rossi',
    address: { street: '1-9-13 Ginza', city: 'Tokyo', state: 'Tokyo', country: 'Japan', postalCode: '104-0061' },
    emergencyContact: { name: 'Yuki Tanaka', relationship: 'Spouse', phone: '+81 3-555-0177' },
    skills: ['Figma', 'UI Design', 'Design Systems', 'Prototyping'],
    notes: 'Contract designer supporting the product team.',
    documents: [{ id: 'doc-5', name: 'Employment Contract', category: 'contract', fileName: 'kenji-tanaka-contract.pdf', fileType: 'application/pdf', fileSize: 310200, uploadedAt: '2024-02-01T09:45:00Z', url: null }],
    activities: [],
    createdAt: '2024-02-01T09:45:00Z', updatedAt: daysAgo(5).toISOString(),
  },
  {
    id: 'emp-9', employeeId: 'EMP-0009', firstName: 'Amina', lastName: 'Diallo',
    email: 'amina.diallo@acmecorp.com', phone: '+1 415-555-0142', dateOfBirth: '1998-06-24',
    gender: 'FEMALE', avatarUrl: null, department: 'Customer Support',
    designation: 'Support Specialist', employmentType: 'FULL_TIME', employmentStatus: 'LEAVE_WITHOUT_PAY',
    joiningDate: '2024-05-12', workLocation: 'Remote', manager: 'David Okonkwo',
    address: { street: '45 Market Street', city: 'San Francisco', state: 'CA', country: 'United States', postalCode: '94103' },
    emergencyContact: { name: 'Moussa Diallo', relationship: 'Father', phone: '+1 415-555-0181' },
    skills: ['Customer Support', 'Zendesk', 'Communication', 'Empathy'],
    notes: 'Currently on approved leave without pay.',
    documents: [],
    activities: [{ id: 'act-10', action: 'Submitted leave request', entity: 'Leave without pay', time: '2 weeks ago', timestamp: daysAgo(14).toISOString(), type: 'leave-request', actor: 'Amina Diallo' }],
    createdAt: '2024-05-12T09:00:00Z', updatedAt: daysAgo(14).toISOString(),
  },
  {
    id: 'emp-10', employeeId: 'EMP-0010', firstName: 'Liam', lastName: "O'Connor",
    email: "liam.oconnor@acmecorp.com", phone: '+1 212-555-0142', dateOfBirth: '1990-10-02',
    gender: 'MALE', avatarUrl: null, department: 'Engineering',
    designation: 'Senior Software Engineer', employmentType: 'FULL_TIME',
    employmentStatus: 'ACTIVE', joiningDate: '2021-09-07', workLocation: 'New York',
    manager: 'Marcus Reed',
    address: { street: '777 Third Avenue', city: 'New York', state: 'NY', country: 'United States', postalCode: '10017' },
    emergencyContact: { name: "Siobhan O'Connor", relationship: 'Sister', phone: '+1 212-555-0144' },
    skills: ['TypeScript', 'React', 'Next.js', 'GraphQL', 'PostgreSQL'],
    notes: 'Full-stack engineer on the employee directory feature.',
    documents: [],
    activities: [{ id: 'act-11', action: 'Pushed code', entity: 'employees-directory branch', time: '45 minutes ago', timestamp: daysAgo(0).toISOString(), type: 'update', actor: "Liam O'Connor" }],
    createdAt: '2021-09-07T09:00:00Z', updatedAt: daysAgo(0).toISOString(),
  },
  {
    id: 'emp-11', employeeId: 'EMP-0011', firstName: 'Fatima', lastName: 'Al-Sayed',
    email: 'fatima.alsayed@acmecorp.com', phone: '+971 4-555-0142', dateOfBirth: '1989-08-19',
    gender: 'FEMALE', avatarUrl: null, department: 'Operations',
    designation: 'Operations Manager', employmentType: 'FULL_TIME', employmentStatus: 'ACTIVE',
    joiningDate: '2020-11-30', workLocation: 'Dubai', manager: null,
    address: { street: 'Sheikh Zayed Road', city: 'Dubai', state: 'Dubai', country: 'United Arab Emirates', postalCode: '' },
    emergencyContact: { name: 'Omar Al-Sayed', relationship: 'Spouse', phone: '+971 4-555-0192' },
    skills: ['Operations', 'Vendor Management', 'Logistics', 'Process Improvement'],
    notes: 'Manages office operations across the MENA region.',
    documents: [],
    activities: [],
    createdAt: '2020-11-30T09:00:00Z', updatedAt: daysAgo(10).toISOString(),
  },
  {
    id: 'emp-12', employeeId: 'EMP-0012', firstName: 'Noah', lastName: 'Dubois',
    email: 'noah.dubois@acmecorp.com', phone: '+33 1-555-0142', dateOfBirth: '1995-02-28',
    gender: 'MALE', avatarUrl: null, department: 'Legal',
    designation: 'Legal Counsel', employmentType: 'PART_TIME', employmentStatus: 'ACTIVE',
    joiningDate: '2023-08-18', workLocation: 'Paris', manager: null,
    address: { street: 'Avenue des Champs-Élysées', city: 'Paris', state: 'Île-de-France', country: 'France', postalCode: '75008' },
    emergencyContact: { name: 'Claire Dubois', relationship: 'Sister', phone: '+33 1-555-0183' },
    skills: ['Contract Law', 'Compliance', 'Intellectual Property', 'Negotiation'],
    notes: 'Part-time counsel supporting corporate and employment law.',
    documents: [{ id: 'doc-6', name: 'Identity Proof', category: 'id-proof', fileName: 'noah-dubois-id.pdf', fileType: 'application/pdf', fileSize: 890100, uploadedAt: '2023-08-18T11:00:00Z', url: null }],
    activities: [],
    createdAt: '2023-08-18T11:00:00Z', updatedAt: daysAgo(7).toISOString(),
  },
  {
    id: 'emp-13', employeeId: 'EMP-0013', firstName: 'Sophie', lastName: 'Lambert',
    email: 'sophie.lambert@acmecorp.com', phone: '+1 212-555-0142', dateOfBirth: '1997-11-11',
    gender: 'FEMALE', avatarUrl: null, department: 'Finance',
    designation: 'Finance Analyst', employmentType: 'PART_TIME', employmentStatus: 'ACTIVE',
    joiningDate: '2024-01-15', workLocation: 'New York', manager: 'James Wilson',
    address: { street: '200 W Madison St', city: 'New York', state: 'NY', country: 'United States', postalCode: '10001' },
    emergencyContact: { name: 'Paul Lambert', relationship: 'Father', phone: '+1 212-555-0194' },
    skills: ['Excel', 'Budgeting', 'Accounts Payable', 'Reconciliation'],
    notes: 'Part-time analyst supporting the finance team.',
    documents: [],
    activities: [],
    createdAt: '2024-01-15T09:00:00Z', updatedAt: daysAgo(3).toISOString(),
  },
  {
    id: 'emp-14', employeeId: 'EMP-0014', firstName: 'Carlos', lastName: 'Mendoza',
    email: 'carlos.mendoza@acmecorp.com', phone: '+1 305-555-0142', dateOfBirth: '1988-12-03',
    gender: 'MALE', avatarUrl: null, department: 'Sales',
    designation: 'Sales Representative', employmentType: 'FULL_TIME', employmentStatus: 'RESIGNED',
    joiningDate: '2021-05-20', workLocation: 'Miami', manager: 'David Okonkwo',
    address: { street: 'Biscayne Boulevard', city: 'Miami', state: 'FL', country: 'United States', postalCode: '33132' },
    emergencyContact: { name: 'Lucia Mendoza', relationship: 'Sister', phone: '+1 305-555-0175' },
    skills: ['Sales', 'Lead Generation', 'Cold Calling', 'CRM'],
    notes: 'Resigned effective end of November. Exit interview pending.',
    documents: [],
    activities: [{ id: 'act-12', action: 'Submitted resignation', entity: 'Resignation', time: '3 weeks ago', timestamp: daysAgo(21).toISOString(), type: 'update', actor: 'Carlos Mendoza' }],
    createdAt: '2021-05-20T09:00:00Z', updatedAt: daysAgo(21).toISOString(),
  },
  {
    id: 'emp-15', employeeId: 'EMP-0015', firstName: 'Yuki', lastName: 'Sato',
    email: 'yuki.sato@acmecorp.com', phone: '+81 3-555-0142', dateOfBirth: '1992-07-09',
    gender: 'FEMALE', avatarUrl: null, department: 'Engineering',
    designation: 'Software Engineer', employmentType: 'INTERN', employmentStatus: 'ACTIVE',
    joiningDate: '2024-09-02', workLocation: 'Tokyo', manager: 'Marcus Reed',
    address: { street: '1-9-13 Ginza', city: 'Tokyo', state: 'Tokyo', country: 'Japan', postalCode: '104-0061' },
    emergencyContact: { name: 'Hiroshi Sato', relationship: 'Father', phone: '+81 3-555-0186' },
    skills: ['TypeScript', 'React', 'JavaScript', 'HTML/CSS'],
    notes: 'Engineering intern for the fall cohort.',
    documents: [{ id: 'doc-7', name: 'Identity Proof', category: 'id-proof', fileName: 'yuki-sato-id.pdf', fileType: 'application/pdf', fileSize: 670400, uploadedAt: '2024-09-02T09:30:00Z', url: null }],
    activities: [{ id: 'act-13', action: 'Updated profile', entity: 'Emergency contact', time: '1 week ago', timestamp: daysAgo(7).toISOString(), type: 'update', actor: 'Yuki Sato' }],
    createdAt: '2024-09-02T09:30:00Z', updatedAt: daysAgo(7).toISOString(),
  },
  {
    id: 'emp-16', employeeId: 'EMP-0016', firstName: 'Olivia', lastName: 'Hart',
    email: 'olivia.hart@acmecorp.com', phone: '+44 20-555-0142', dateOfBirth: '1984-06-17',
    gender: 'FEMALE', avatarUrl: null, department: 'Human Resources',
    designation: 'Recruiter', employmentType: 'CONTRACT', employmentStatus: 'ACTIVE',
    joiningDate: '2024-03-10', workLocation: 'London', manager: 'Priya Nair',
    address: { street: '10 Downing Street', city: 'London', state: 'England', country: 'United Kingdom', postalCode: 'SW1A 2AA' },
    emergencyContact: { name: 'Ethan Hart', relationship: 'Spouse', phone: '+44 20-555-0197' },
    skills: ['Recruitment', 'Sourcing', 'Interviewing', 'ATS'],
    notes: 'Contract recruiter supporting technical hiring.',
    documents: [],
    activities: [],
    createdAt: '2024-03-10T09:00:00Z', updatedAt: daysAgo(4).toISOString(),
  },
  {
    id: 'emp-17', employeeId: 'EMP-0017', firstName: 'Leo', lastName: 'Nguyen',
    email: 'leo.nguyen@acmecorp.com', phone: '+1 212-555-0142', dateOfBirth: '1991-04-30',
    gender: 'OTHER', avatarUrl: null, department: 'Engineering',
    designation: 'Software Engineer', employmentType: 'FULL_TIME', employmentStatus: 'RETIRED',
    joiningDate: '2019-01-14', workLocation: 'New York', manager: 'Marcus Reed',
    address: { street: '350 5th Avenue', city: 'New York', state: 'NY', country: 'United States', postalCode: '10118' },
    emergencyContact: { name: 'Mai Nguyen', relationship: 'Sibling', phone: '+1 212-555-0168' },
    skills: ['Go', 'Distributed Systems', 'Kubernetes', 'AWS'],
    notes: 'Retired March 2024 after 5 years of service.',
    documents: [],
    activities: [],
    createdAt: '2019-01-14T09:00:00Z', updatedAt: daysAgo(60).toISOString(),
  },
  {
    id: 'emp-18', employeeId: 'EMP-0018', firstName: 'Hannah', lastName: 'Petrov',
    email: 'hannah.petrov@acmecorp.com', phone: '+1 206-555-0142', dateOfBirth: '1996-09-21',
    gender: 'FEMALE', avatarUrl: null, department: 'Engineering',
    designation: 'Software Engineer', employmentType: 'FULL_TIME', employmentStatus: 'ACTIVE',
    joiningDate: '2024-10-14', workLocation: 'Seattle', manager: 'Marcus Reed',
    address: { street: '4th Avenue', city: 'Seattle', state: 'WA', country: 'United States', postalCode: '98101' },
    emergencyContact: { name: 'Ivan Petrov', relationship: 'Father', phone: '+1 206-555-0159' },
    skills: ['TypeScript', 'React', 'Next.js', 'Tailwind CSS'],
    notes: 'New joiner on the frontend platform team.',
    documents: [],
    activities: [{ id: 'act-14', action: 'Checked in', entity: 'Head Office', time: '8:30 AM', timestamp: daysAgo(0).toISOString(), type: 'check-in', actor: 'Hannah Petrov' }],
    createdAt: '2024-10-14T09:00:00Z', updatedAt: daysAgo(0).toISOString(),
  },
];

