import { ForbiddenException } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { PrismaService } from '../prisma/prisma.service';
import { JwtPayload } from '../auth/crypto';
import { parseCsv, parseXlsx } from '../common/tabular-files';

const actor: JwtPayload = { sub: 'user-own', email: 'employee@example.test', orgId: 'org-own', role: 'employee', permissions: [], iat: 1, exp: 9999999999 };

describe('ReportsService access boundaries', () => {
  const prisma = {
    organization: { findFirst: jest.fn().mockResolvedValue({ name: 'Example Org' }) },
    organizationMembership: { findFirst: jest.fn() },
    employeeProfile: { findFirst: jest.fn(), findMany: jest.fn().mockResolvedValue([]), count: jest.fn(), groupBy: jest.fn() },
    employmentRecord: { count: jest.fn() },
    department: { findMany: jest.fn() },
    designation: { findMany: jest.fn() },
    attendanceRecord: { groupBy: jest.fn(), findMany: jest.fn() },
    leaveApplication: { groupBy: jest.fn(), findMany: jest.fn() },
    leaveBalance: { findMany: jest.fn() },
    employeeDocument: { findMany: jest.fn() },
    documentRequirement: { findMany: jest.fn() },
    payrollRecord: { findMany: jest.fn() },
  };
  let service: ReportsService;
  beforeEach(() => {
    jest.clearAllMocks();
    service = new ReportsService(prisma as unknown as PrismaService);
  });

  it('denies management reports to employees before aggregation', async () => {
    prisma.organizationMembership.findFirst.mockResolvedValue({ role: { key: 'employee', permissions: [{ permission: { key: 'employees.view' } }] } });
    await expect(service.workforce(actor, {})).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.employeeProfile.count).not.toHaveBeenCalled();
  });

  it('does not allow employee users to open organization overview', async () => {
    prisma.organizationMembership.findFirst.mockResolvedValue({ role: { key: 'employee', permissions: [] } });
    await expect(service.overview(actor, {})).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('requires reports.view to open organization overview for non-admin roles', async () => {
    prisma.organizationMembership.findFirst.mockResolvedValue({ role: { key: 'hr_manager', permissions: [{ permission: { key: 'employees.view' } }] } });
    await expect(service.overview({ ...actor, role: 'hr_manager', permissions: ['employees.view'] }, {})).rejects.toThrow('Missing reports.view permission');
  });

  it('serves only permission-authorized report sections within the active organization', async () => {
    prisma.organizationMembership.findFirst.mockResolvedValue({ role: { key: 'hr_manager', permissions: [
      { permission: { key: 'reports.view' } }, { permission: { key: 'employees.view' } },
    ] } });
    prisma.employeeProfile.count.mockResolvedValue(0);
    prisma.employeeProfile.groupBy.mockResolvedValue([]);
    prisma.employeeProfile.findMany.mockResolvedValue([]);
    prisma.department.findMany.mockResolvedValue([]);
    prisma.designation.findMany.mockResolvedValue([]);
    prisma.employmentRecord.count.mockResolvedValue(0);

    const result = await service.overview({ ...actor, role: 'hr_manager', permissions: ['reports.view', 'employees.view'] }, { organizationId: 'org-other' } as never);

    expect(result.scope).toBe('organization');
    expect(result.organizationId).toBe('org-own');
    expect(Object.keys(result.sections)).toEqual(['workforce']);
    expect(prisma.employeeProfile.count).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ organizationId: 'org-own' }) }));
  });

  it('keeps organization report queries bound to the active membership despite a foreign organizationId filter', async () => {
    prisma.organizationMembership.findFirst.mockResolvedValue({ role: { key: 'hr_manager', permissions: [{ permission: { key: 'employees.view' } }] } });
    prisma.employeeProfile.count.mockResolvedValue(0);
    prisma.employeeProfile.groupBy.mockResolvedValue([]);
    prisma.employeeProfile.findMany.mockResolvedValue([]);
    prisma.department.findMany.mockResolvedValue([]);
    prisma.designation.findMany.mockResolvedValue([]);
    prisma.employmentRecord.count.mockResolvedValue(0);
    await service.workforce({ ...actor, role: 'hr_manager', permissions: ['employees.view'] }, { organizationId: 'org-other' } as never);
    expect(prisma.employeeProfile.count).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ organizationId: 'org-own' }) }));
    expect(prisma.employeeProfile.count).not.toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ organizationId: 'org-other' }) }));
    expect(prisma.employeeProfile.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ organizationId: 'org-own' }), take: 8 }));
  });

  it('denies platform aggregates to a non-platform session before querying organizations', async () => {
    const platformQuery = jest.fn();
    (prisma as unknown as { $queryRaw: jest.Mock }).$queryRaw = platformQuery;
    await expect(service.platform(actor, {})).rejects.toBeInstanceOf(ForbiddenException);
    expect(platformQuery).not.toHaveBeenCalled();
  });

  it('derives the personal profile from the session user and active organization', async () => {
    prisma.organizationMembership.findFirst.mockResolvedValue({ role: { key: 'employee', permissions: [] } });
    prisma.employeeProfile.findFirst.mockResolvedValue({ id: 'profile-own' });
    prisma.attendanceRecord.groupBy.mockResolvedValue([]);
    prisma.leaveApplication.groupBy.mockResolvedValue([]);
    prisma.leaveApplication.findMany.mockResolvedValue([]);
    prisma.leaveBalance.findMany.mockResolvedValue([]);
    prisma.employeeDocument.findMany.mockResolvedValue([]);
    prisma.documentRequirement.findMany.mockResolvedValue([]);
    prisma.payrollRecord.findMany.mockResolvedValue([]);
    await service.personal(actor, { employeeId: 'profile-other' } as never);
    expect(prisma.employeeProfile.findFirst).toHaveBeenCalledWith({ where: { organizationId: 'org-own', userId: 'user-own', deletedAt: null }, select: { id: true, departmentId: true, designationId: true, employmentType: true } });
    expect(prisma.attendanceRecord.groupBy).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ organizationId: 'org-own', employeeProfileId: 'profile-own' }) }));
  });

  it.each(['csv', 'xlsx', 'pdf'] as const)('exports filtered workforce data as %s', async (format) => {
    prisma.organizationMembership.findFirst.mockResolvedValue({ role: { key: 'org_admin', permissions: [] } });
    prisma.employeeProfile.count.mockResolvedValue(2);
    prisma.employeeProfile.groupBy.mockResolvedValue([]);
    prisma.employeeProfile.findMany.mockResolvedValue([{ employeeId: 'EMP-1', hireDate: new Date('2026-01-04T00:00:00.000Z'), user: { firstName: 'Asha', lastName: 'Rao' }, department: { name: 'People' }, designation: { name: 'HR' } }]);
    prisma.department.findMany.mockResolvedValue([]);
    prisma.designation.findMany.mockResolvedValue([]);
    prisma.employmentRecord.count.mockResolvedValue(0);
    const result = await service.exportReport({ ...actor, role: 'org_admin' }, 'workforce', { from: '2026-01-01', to: '2026-01-31', departmentId: 'department-1' } as never, format);
    expect(result.filename).toMatch(new RegExp(`\\.${format}$`));
    expect(Buffer.isBuffer(result.body)).toBe(true);
    if (format === 'csv') {
      const table = parseCsv(result.body.toString('utf8'));
      expect(table.headers).toContain('Selected filters');
      expect(table.rows.some((row) => row.includes('Example Org'))).toBe(true);
      expect(table.rows.some((row) => row.includes('Asha'))).toBe(true);
    } else if (format === 'xlsx') {
      const table = parseXlsx(result.body);
      expect(table.headers).toContain('Selected filters');
      expect(table.rows.some((row) => row.includes('Example Org'))).toBe(true);
      expect(table.rows.some((row) => row.includes('Asha'))).toBe(true);
    } else {
      expect(result.body.subarray(0, 8).toString('latin1')).toContain('%PDF-1.4');
      expect(result.body.toString('latin1')).toContain('Example Org');
    }
  });
});
