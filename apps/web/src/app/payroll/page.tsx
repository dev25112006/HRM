'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { StatCard } from '@/components/dashboard/StatCard';
import { Chart } from '@/components/charts/Chart';
import { MOCK_PAYROLL } from '@/lib/mockData';
import { fetchHealth } from '@/lib/api';
import { IconPayroll, IconCurrency, IconUsers } from '@/components/ui/icons';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export default function PayrollPage() {
  const [apiStatus, setApiStatus] = useState<'checking' | 'connected' | 'error'>('checking');
  const [refreshing, setRefreshing] = useState(false);

  const checkHealth = async () => {
    setRefreshing(true);
    setApiStatus('checking');
    const result = await fetchHealth();
    if (result.ok) setApiStatus('connected');
    else setApiStatus('error');
    setRefreshing(false);
  };

  useEffect(() => {
    void checkHealth();
  }, []);

  const totalEmployees = MOCK_PAYROLL.totalEmployees;
  const totalPayroll = MOCK_PAYROLL.totalPayroll;
  const pendingPayroll = MOCK_PAYROLL.pendingPayroll;
  const employees = MOCK_PAYROLL.employees;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payroll"
        description="Manage employee compensation and payroll processing"
      />
      
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Payroll"
          value={totalPayroll.toLocaleString()}
          subtitle="Current period"
          variant="default"
          icon={IconCurrency}
        />
        <StatCard
          title="Total Employees"
          value=totalEmployees
          subtitle="Active staff"
          variant="info"
          icon={IconUsers}
        />
        <StatCard
          title="Pending Payroll"
          value=pendingPayroll.toLocaleString()
          subtitle="Awaiting processing"
          variant="warning"
          icon={IconCurrency}
        />
        <StatCard
          title="Avg. Monthly Salary"
          value=(totalPayroll / totalEmployees).toLocaleString()
          subtitle="Per employee"
          variant="default"
          icon={IconCurrency}
        />
      </div>

      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        <Card>
          <h3 className="mb-4 text-sm font-medium text-slate-500">Pay Period</h3>
          <p className="text-xl font-medium text-slate-900">{MOCK_PAYROLL.currentPeriod}</p>
          <p className="text-sm text-slate-500">{MOCK_PAYROLL.startDate.slice(0, 10)} - {MOCK_PAYROLL.endDate.slice(0, 10)}</p>
        </div>

        <Card>
          <h3 className="mb-4 text-sm font-medium text-slate-500">Payroll Breakdown</h3>
          <div className="grid grid-cols-2 gap-2">
            {MOCK_PAYROLL.breakdown.map((item) => (
              <div key={item.category} className="rounded-lg border border-slate-200 p-3">
                <p className="text-sm font-medium text-slate-500">{item.category}</p>
                <p className="text-right font-medium">${item.amount.toLocaleString()}</p>
              </div>
            ))}
          </div>
        </div>

        <Card>
          <h3 className="mb-4 text-sm font-medium text-slate-500">Deductions & Taxes</h3>
          <div className="grid grid-cols-2 gap-2">
            {MOCK_PAYROLL.deductions.map((item) => (
              <div key={item.category} className="rounded-lg border border-slate-200 p-3">
                <p className="text-sm font-medium text-slate-500">{item.category}</p>
                <p className="text-right font-medium">-${item.amount.toLocaleString()}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6">
        <h3 className="mb-4 text-sm font-medium text-slate-500">Employee Payments</h3>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Position</th>
                <th className="px-4 py-3">Salary</th>
                <th className="px-4 py-3">Pay Period</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {MOCK_PAYROLL.employees.map((emp) => (
                <tr key={emp.id} className="border-b hover:bg-slate-50">
                  <td className="px-4 py-3">{emp.name}</td>
                  <td className="px-4 py-3">{emp.position}</td>
                  <td className="px-4 py-3">${emp.salary.toLocaleString()}</td>
                  <td className="px-4 py-3">{MOCK_PAYROLL.currentPeriod}</td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-1 rounded-xs text-xs font-medium bg-success/10 text-success-600">
                      Paid
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
"