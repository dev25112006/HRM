import { ConflictException } from '@nestjs/common';
import { PayrollPeriodStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { JwtPayload } from '../auth/crypto';
import { PayrollService } from './payroll.service';

const user = {
  sub: 'payroll-manager',
  email: 'payroll@example.test',
  orgId: 'org-1',
  role: 'hr_manager',
  permissions: ['payroll.calculate', 'payroll.finalize'],
  iat: 1,
  exp: 2,
} satisfies JwtPayload;

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

function createConcurrencyHarness(
  initialStatus: PayrollPeriodStatus,
  options: {
    beforeEmployees?: () => Promise<void>;
    failCreateRecords?: boolean;
    onLockAcquired?: () => void;
  } = {},
) {
  let status = initialStatus;
  let records: Array<Record<string, unknown>> = [{ id: 'existing-record' }];
  let lockTail = Promise.resolve();
  let activeLocks = 0;
  let maximumActiveLocks = 0;
  let employeeQueryCount = 0;
  let lastTransaction: {
    payrollRecord: { deleteMany: jest.Mock; createMany: jest.Mock };
    payrollPeriod: { update: jest.Mock };
    $queryRaw: jest.Mock;
  } | undefined;

  const employeeProfile = {
    findMany: jest.fn(async () => {
      employeeQueryCount++;
      await options.beforeEmployees?.();
      return [{ id: 'employee-1', employeeId: 'EMP-1' }];
    }),
  };
  const employeeSalaryAssignment = {
    findMany: jest.fn().mockResolvedValue([{
      salaryStructure: {
        currency: 'USD',
        monthlyBaseSalary: new Prisma.Decimal('1000.00'),
        components: [],
      },
    }]),
  };
  const attendanceRecord = { findMany: jest.fn().mockResolvedValue([]) };
  const leaveApplication = { findMany: jest.fn().mockResolvedValue([]) };
  const auditLog = { create: jest.fn().mockResolvedValue(undefined) };

  const prisma = {
    $transaction: jest.fn(async (callback: (tx: Record<string, unknown>) => Promise<unknown>) => {
      const originalStatus = status;
      const originalRecords = records;
      let releaseLock: (() => void) | undefined;
      const tx = {
        $queryRaw: jest.fn(async (query: TemplateStringsArray) => {
          if (!query.join(' ').includes('FOR UPDATE')) {
            throw new Error('Payroll period transactions must take a row-level lock');
          }
          const previous = lockTail;
          let unlock!: () => void;
          lockTail = new Promise<void>((resolve) => { unlock = resolve; });
          await previous;
          activeLocks++;
          maximumActiveLocks = Math.max(maximumActiveLocks, activeLocks);
          releaseLock = () => {
            activeLocks--;
            unlock();
          };
          options.onLockAcquired?.();
          return [{ id: 'period-1' }];
        }),
        payrollPeriod: {
          findFirst: jest.fn().mockImplementation(async () => ({
            id: 'period-1',
            status,
            startDate: new Date('2024-02-01T00:00:00.000Z'),
            endDate: new Date('2024-02-29T00:00:00.000Z'),
          })),
          update: jest.fn().mockImplementation(async ({ data }: { data: { status: PayrollPeriodStatus } }) => {
            status = data.status;
            return { id: 'period-1', status };
          }),
        },
        employeeProfile,
        employeeSalaryAssignment,
        attendanceRecord,
        leaveApplication,
        payrollRecord: {
          deleteMany: jest.fn().mockImplementation(async () => {
            records = [];
            return { count: 1 };
          }),
          createMany: jest.fn().mockImplementation(async ({ data }: { data: Array<Record<string, unknown>> }) => {
            if (options.failCreateRecords) throw new Error('simulated record insert failure');
            records = [...records, ...data];
            return { count: data.length };
          }),
        },
        auditLog,
      };
      lastTransaction = tx;
      try {
        return await callback(tx);
      } catch (error) {
        status = originalStatus;
        records = originalRecords;
        throw error;
      } finally {
        releaseLock?.();
      }
    }),
  } as unknown as PrismaService;

  return {
    service: new PayrollService(prisma),
    prisma,
    getStatus: () => status,
    getRecords: () => records,
    getMaximumActiveLocks: () => maximumActiveLocks,
    getEmployeeQueryCount: () => employeeQueryCount,
    getLastTransaction: () => lastTransaction,
  };
}

describe('PayrollService', () => {
  it('uses decimal arithmetic and avoids double-counting unpaid leave and attendance', async () => {
    const savedRecords: Array<Record<string, unknown>> = [];
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'period-1' }]),
      payrollPeriod: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'period-1',
          status: PayrollPeriodStatus.DRAFT,
          startDate: new Date('2024-02-01T00:00:00.000Z'),
          endDate: new Date('2024-02-29T00:00:00.000Z'),
        }),
        update: jest.fn().mockResolvedValue({ id: 'period-1', status: PayrollPeriodStatus.CALCULATED }),
      },
      employeeProfile: {
        findMany: jest.fn().mockResolvedValue([{ id: 'employee-1', employeeId: 'EMP-1' }]),
      },
      employeeSalaryAssignment: {
        findMany: jest.fn().mockResolvedValue([{
          salaryStructure: {
            currency: 'USD',
            monthlyBaseSalary: new Prisma.Decimal('1000.00'),
            components: [
              {
                amount: new Prisma.Decimal('100.00'),
                salaryComponent: { code: 'BONUS', type: 'EARNING', calculation: 'FIXED' },
              },
              {
                amount: new Prisma.Decimal('20.00'),
                salaryComponent: { code: 'INSURANCE', type: 'DEDUCTION', calculation: 'FIXED' },
              },
            ],
          },
        }]),
      },
      attendanceRecord: {
        findMany: jest.fn().mockResolvedValue([
          { date: new Date('2024-02-02T00:00:00.000Z'), status: 'ABSENT' },
          { date: new Date('2024-02-03T00:00:00.000Z'), status: 'HALF_DAY' },
        ]),
      },
      leaveApplication: {
        findMany: jest.fn().mockResolvedValue([{
          startDate: new Date('2024-02-02T00:00:00.000Z'),
          endDate: new Date('2024-02-02T00:00:00.000Z'),
          halfDayPeriod: 'FULL_DAY',
          daysRequested: new Prisma.Decimal('1.00'),
        }]),
      },
      payrollRecord: {
        deleteMany: jest.fn(),
        createMany: jest.fn().mockImplementation(({ data }) => {
          savedRecords.push(...data);
          return Promise.resolve({ count: data.length });
        }),
      },
      auditLog: { create: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn((callback: (client: typeof tx) => Promise<unknown>) => callback(tx)),
    } as unknown as PrismaService;
    const service = new PayrollService(prisma);

    const result = await service.calculatePayrollPeriod(user, 'period-1');

    expect(result.recordCount).toBe(1);
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(savedRecords[0]).toEqual(expect.objectContaining({
      basePay: new Prisma.Decimal('948.28'),
      grossEarnings: new Prisma.Decimal('1043.11'),
      totalDeductions: new Prisma.Decimal('18.97'),
      netPay: new Prisma.Decimal('1024.14'),
      unpaidDays: new Prisma.Decimal('1.5'),
    }));
    expect(tx.payrollRecord.createMany).toHaveBeenCalledTimes(1);
    expect(tx.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ action: 'payroll.period.calculate', organizationId: 'org-1' }),
    }));
  });

  it('does not allow a finalized period to be finalized or changed again', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'period-1' }]),
      payrollPeriod: {
        findFirst: jest.fn().mockResolvedValue({ id: 'period-1', status: PayrollPeriodStatus.FINALIZED }),
        update: jest.fn(),
      },
      auditLog: { create: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn((callback: (client: typeof tx) => Promise<unknown>) => callback(tx)),
    } as unknown as PrismaService;
    const service = new PayrollService(prisma);

    await expect(service.transitionPayrollPeriod(user, 'period-1', 'FINALIZED'))
      .rejects.toBeInstanceOf(ConflictException);
    expect(tx.payrollPeriod.update).not.toHaveBeenCalled();
    expect(tx.auditLog.create).not.toHaveBeenCalled();
  });

  it('holds the period lock while calculating before concurrent review, approval and finalization', async () => {
    const employeesStarted = deferred<void>();
    const continueCalculation = deferred<void>();
    const harness = createConcurrencyHarness(PayrollPeriodStatus.CALCULATED, {
      beforeEmployees: async () => {
        employeesStarted.resolve();
        await continueCalculation.promise;
      },
    });

    const calculation = harness.service.calculatePayrollPeriod(user, 'period-1');
    await employeesStarted.promise;
    const review = harness.service.transitionPayrollPeriod(user, 'period-1', 'REVIEWED');
    const approval = harness.service.transitionPayrollPeriod(user, 'period-1', 'APPROVED');
    const finalization = harness.service.transitionPayrollPeriod(user, 'period-1', 'FINALIZED');

    expect(harness.getStatus()).toBe(PayrollPeriodStatus.CALCULATED);
    continueCalculation.resolve();
    await Promise.all([calculation, review, approval, finalization]);

    expect(harness.getMaximumActiveLocks()).toBe(1);
    expect(harness.getStatus()).toBe(PayrollPeriodStatus.FINALIZED);
    expect(harness.getLastTransaction()?.$queryRaw).toBeDefined();
  });

  it('serializes a calculation attempted concurrently with approval of a reviewed period', async () => {
    const lockAcquired = deferred<void>();
    const harness = createConcurrencyHarness(PayrollPeriodStatus.REVIEWED, {
      onLockAcquired: () => lockAcquired.resolve(),
    });

    const calculation = harness.service.calculatePayrollPeriod(user, 'period-1');
    await lockAcquired.promise;
    const approval = harness.service.transitionPayrollPeriod(user, 'period-1', 'APPROVED');

    await expect(calculation).rejects.toBeInstanceOf(ConflictException);
    await expect(approval).resolves.toEqual(expect.objectContaining({ status: PayrollPeriodStatus.APPROVED }));
    expect(harness.getStatus()).toBe(PayrollPeriodStatus.APPROVED);
    expect(harness.getLastTransaction()?.payrollRecord.deleteMany).not.toHaveBeenCalled();
  });

  it('serializes simultaneous calculations on the same payroll period', async () => {
    const firstCalculationStarted = deferred<void>();
    const continueFirstCalculation = deferred<void>();
    const harness = createConcurrencyHarness(PayrollPeriodStatus.DRAFT, {
      beforeEmployees: async () => {
        if (harness.getEmployeeQueryCount() === 1) {
          firstCalculationStarted.resolve();
          await continueFirstCalculation.promise;
        }
      },
    });

    const first = harness.service.calculatePayrollPeriod(user, 'period-1');
    await firstCalculationStarted.promise;
    const second = harness.service.calculatePayrollPeriod(user, 'period-1');
    continueFirstCalculation.resolve();
    await Promise.all([first, second]);

    expect(harness.getMaximumActiveLocks()).toBe(1);
    expect(harness.getStatus()).toBe(PayrollPeriodStatus.CALCULATED);
    expect(harness.getEmployeeQueryCount()).toBe(2);
  });

  it('rejects calculation after finalization without changing existing records', async () => {
    const harness = createConcurrencyHarness(PayrollPeriodStatus.FINALIZED);

    await expect(harness.service.calculatePayrollPeriod(user, 'period-1'))
      .rejects.toBeInstanceOf(ConflictException);

    expect(harness.getStatus()).toBe(PayrollPeriodStatus.FINALIZED);
    expect(harness.getRecords()).toEqual([{ id: 'existing-record' }]);
  });

  it('rolls back record replacement and period status when record insertion fails', async () => {
    const harness = createConcurrencyHarness(PayrollPeriodStatus.DRAFT, { failCreateRecords: true });

    await expect(harness.service.calculatePayrollPeriod(user, 'period-1'))
      .rejects.toThrow('simulated record insert failure');

    expect(harness.getStatus()).toBe(PayrollPeriodStatus.DRAFT);
    expect(harness.getRecords()).toEqual([{ id: 'existing-record' }]);
  });

  it('returns standard payslips without detailed component breakdown on Professional', async () => {
    const record = { id: 'record-1', calculationDetails: { basePay: '1000.00', components: [{ code: 'HRA', type: 'EARNING', amount: '200.00' }] } };
    const prisma = {
      employeeProfile: { findFirst: jest.fn().mockResolvedValue({ id: 'employee-1' }) },
      payrollRecord: { findMany: jest.fn().mockResolvedValue([record]) },
      tenantSubscription: { findUnique: jest.fn().mockResolvedValue({ entitlements: { detailedPayslips: false }, plan: { entitlements: { detailedPayslips: true } } }) },
    };
    const result = await new PayrollService(prisma as unknown as PrismaService).findMyPayrollRecords(user);
    expect(result[0]).toMatchObject({ id: 'record-1', payslipDetailLevel: 'STANDARD' });
    expect(result[0]).not.toHaveProperty('calculationDetails');
  });

  it('returns only persisted payroll components for Enterprise detailed payslips', async () => {
    const breakdown = { basePay: '1000.00', components: [{ code: 'HRA', type: 'EARNING', amount: '200.00' }] };
    const prisma = {
      employeeProfile: { findFirst: jest.fn().mockResolvedValue({ id: 'employee-1' }) },
      payrollRecord: { findMany: jest.fn().mockResolvedValue([{ id: 'record-1', calculationDetails: breakdown }]) },
      tenantSubscription: { findUnique: jest.fn().mockResolvedValue({ entitlements: { detailedPayslips: true }, plan: { entitlements: {} } }) },
    };
    const result = await new PayrollService(prisma as unknown as PrismaService).findMyPayrollRecords(user);
    expect(result[0]).toMatchObject({ id: 'record-1', payslipDetailLevel: 'DETAILED', calculationDetails: breakdown });
  });
});
