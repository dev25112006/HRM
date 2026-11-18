import Link from 'next/link'
import { useAuth } from '@/lib/use-auth'

export function EmployeeNavBar() {
  const { user, loading } = useAuth()

  if (loading) {
    return <div>Loading...</div>
  }

  return (
    <nav className="bg-indigo-600 text-white p-4">
      <div className="max-w-2xl mx-auto">
        <h2 className="text-lg font-bold mb-3">Employee</h2>
        <ul className="space-y-2">
          <li>
            <Link
              href="/employee/dashboard"
              className="block px-4 py-2 hover:bg-white hover:text-indigo-800 rounded"
            >
              My Dashboard
            </Link>
          </li>
          <li>
            <Link
              href="/employee/profile"
              className="block px-4 py-2 hover:bg-white hover:text-indigo-800 rounded"
            >
              My Profile
            </Link>
          </li>
          <li>
            <Link
              href="/employee/attendance"
              className="block px-4 py-2 hover:bg-white hover:text-indigo-800 rounded"
            >
              My Attendance
            </Link>
          </li>
          <li>
            <Link
              href="/employee/leaves"
              className="block px-4 py-2 hover:bg-white hover:text-indigo-800 rounded"
            >
              My Leaves
            </Link>
          </li>
          {/* <li>
            <Link
              href="/employee/payslips"
              className="block px-4 py-2 hover:bg-white hover:text-indigo-800 rounded"
            >
              My Payslips
            </Link>
          </li> */}
        </ul>
      </div>
    </nav>
  )
}