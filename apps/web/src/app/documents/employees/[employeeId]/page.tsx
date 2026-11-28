'use client';

import { useParams } from 'next/navigation';
import EmployeeDocumentDetail from '@/components/documents/EmployeeDocumentDetail';

export default function EmployeeDocumentDetailPage() {
  const params = useParams<{ employeeId: string }>();
  const employeeId = params?.employeeId;
  return employeeId ? <EmployeeDocumentDetail employeeId={employeeId} /> : <p role="alert">Employee ID is missing.</p>;
}
