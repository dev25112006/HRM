import React from 'react';
import { useAuth } from '@/lib/use-auth';
import Link from 'next/link';

export const PlatformNav: React.FC = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return <div>Loading navigation...</div>;
  }

  return (
    <nav className="bg-blue-600 text-white p-3">
      <div className="max-w-2xl mx-auto">
        <h2 className="text-lg font-bold mb-3">Platform Admin</h2>
        <ul className="space-y-2">
          <li>
            <Link
              href="/platform/dashboard"
              className="block px-4 py-2 hover:bg-white hover:text-blue-800 rounded"
            >
              Dashboard
            </Link>
          </li>
          <li>
            <Link
              href="/platform/organizations"
              className="block px-4 py-2 hover:bg-white hover:text-blue-800 rounded"
            >
              Organizations
            </Link>
          </li>
        </ul>
      </div>
    </nav>
  );
};