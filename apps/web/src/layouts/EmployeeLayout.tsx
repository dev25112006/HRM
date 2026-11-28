import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/use-auth';

interface EmployeeLayoutProps {
  children: React.ReactNode;
}

export const EmployeeLayout: React.FC<EmployeeLayoutProps> = ({
  children,
}) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <div>Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-indigo-600 text-white p-4">
        <div className="w-full">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-bold">HRM Employee</h1>
            <span className="text-sm">Welcome, {user?.firstName}</span>
          </div>
          <div className="mt-2">
            <Link
              href="/employee/dashboard"
              className="bg-white text-indigo-600 hover:text-indigo-800 px-3 py-1 rounded"
            >
              Dashboard
            </Link>
            <Link
              href="/employee/profile"
              className="bg-white text-indigo-600 hover:text-indigo-800 px-3 py-1 rounded ml-2"
            >
              Profile
            </Link>
            <Link
              href="/employee/attendance"
              className="bg-white text-indigo-600 hover:text-indigo-800 px-3 py-1 rounded ml-2"
            >
              Attendance
            </Link>
            <Link
              href="/employee/leave"
              className="bg-white text-indigo-600 hover:text-indigo-800 px-3 py-1 rounded ml-2"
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
