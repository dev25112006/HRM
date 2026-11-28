import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/use-auth';

interface HrManagerLayoutProps {
  children: React.ReactNode;
}

export const HrManagerLayout: React.FC<HrManagerLayoutProps> = ({
  children,
}) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <div>Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-purple-600 text-white p-4">
        <div className="w-full">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-bold">HRM HR Manager</h1>
            <span className="text-sm">Welcome, {user?.firstName}</span>
          </div>
          <div className="mt-2">
            <Link
              href="/hr/dashboard"
              className="bg-white text-purple-600 hover:text-purple-800 px-3 py-1 rounded"
            >
              Dashboard
            </Link>
            <Link
              href="/hr/employees"
              className="bg-white text-purple-600 hover:text-purple-800 px-3 py-1 rounded ml-2"
            >
              Employees
            </Link>
            <Link
              href="/hr/attendance"
              className="bg-white text-purple-600 hover:text-purple-800 px-3 py-1 rounded ml-2"
            >
              Attendance
            </Link>
            <Link
              href="/hr/leave"
              className="bg-white text-purple-600 hover:text-purple-800 px-3 py-1 rounded ml-2"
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
