import React from 'react';
import { OrganizationAdminLayout } from '@/layouts/OrganizationAdminLayout';
import { OrganizationNav } from '@/components/navigation/OrganizationNav';

export const OrganizationDashboardPage: React.FC = () => {
  return (
    <OrganizationAdminLayout>
      <OrganizationNav />
      <div className="p-6">
        <h2 className="text-2xl font-bold mb-6">Organization Dashboard</h2>
        <p className="text-lg">
          Welcome to your organization dashboard. You can manage employees,
          attendance, leave, recruitment, payroll, and organization settings.
        </p>
      </div>
    </OrganizationAdminLayout>
  );
};

export default OrganizationDashboardPage;