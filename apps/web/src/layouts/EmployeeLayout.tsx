import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/use-auth';
import { BrandLogo } from '@/components/branding/BrandLogo';

interface EmployeeLayoutProps {
  children: React.ReactNode;
}

export const EmployeeLayout: React.FC<EmployeeLayoutProps> = ({
  children,
}) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="flex min-h-48 items-center justify-center bg-sidebar"><BrandLogo className="h-12 w-48 rounded-md" /></div>;
  }

  return (
    <div className="min-h-screen bg-background">
      <nav className="bg-sidebar text-white p-4">
        <div className="w-full">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4"><BrandLogo className="h-10 w-40 rounded-md" /><h1 className="text-xl font-bold">Employee</h1></div>
            <span className="text-sm">Welcome, {user?.firstName}</span>
          </div>
          <div className="mt-2">
            <Link
              href="/employee/dashboard"
              className="bg-white text-sidebar hover:text-primary px-3 py-1 rounded"
            >
              Dashboard
            </Link>
            <Link
              href="/employee/profile"
              className="bg-white text-sidebar hover:text-primary px-3 py-1 rounded ml-2"
            >
              Profile
            </Link>
            <Link
              href="/employee/attendance"
              className="bg-white text-sidebar hover:text-primary px-3 py-1 rounded ml-2"
            >
              Attendance
            </Link>
            <Link
              href="/employee/leave"
              className="bg-white text-sidebar hover:text-primary px-3 py-1 rounded ml-2"
            >
              Leave
            </Link>
            <Link
              href="/auth/logout"
              className="mt-2 bg-white text-red-600 hover:text-red-800 px-3 py-1 rounded"
            >
              Logout
            </Link>
          </div>
        </div>
      </nav>

      <main className="w-full min-w-0 p-4 sm:p-5 lg:p-6">
        {children}
      </main>
    </div>
  );
};
