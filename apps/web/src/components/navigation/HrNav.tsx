import React from 'react';
import { useAuth } from '@/lib/use-auth';
import Link from 'next/link';

export const HrNav: React.FC = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return <div>Loading navigation...</div>;
  }

  return (
    <nav className="bg-purple-600 text-white p-3">
      <div className="max-w-2xl mx-auto">
        <h2 className="text-lg font-bold mb-3">HR Manager</h2>
        <ul className="space-y-2">
          <li>
            <Link
              href="/hr/dashboard"
              className="block px-4 py-2 hover:bg-white hover:text-purple-800 rounded"
            >
              Dashboard
            </Link>
          </li>
          <li>
            <Link
              href="/hr/employees"
              className="block px-4 py-2 hover:bg-white hover:text-purple-800 rounded"
            >
              Employees
            </Link>
          </li>
          <li>
            <Link
              href="/hr/attendance"
              className="block px-4 py-2 hover:bg-white hover:text-purple-800 rounded"
            >
              Attendance
            </Link>
          </li>
          <li>
            <Link
              href="/hr/leave"
              className="block px-4 py-2 hover:bg-white hover:text-purple-800 rounded"
            >
              Leave
            </Link>
          </li>
        </ul>
      </div>
    </nav>
  );
};