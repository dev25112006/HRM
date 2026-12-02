import { apiFetch } from '@/lib/http';

export type DocumentStatus = 'NOT_UPLOADED' | 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'RESUBMISSION_REQUIRED' | 'EXPIRED';
export type DocumentItem = {
  id: string | null;
  versionId: string | null;
  documentTypeId: string;
  name: string;
  category: string;
  isRequired: boolean;
  isSensitive: boolean;
  employeeCanUpload: boolean;
  requiresExpiry: boolean;
  status: DocumentStatus;
  currentVersion: number | null;
  filename: string | null;
  mimeType: string | null;
  fileSize: number | null;
  uploadedAt: string | null;
  expiryDate: string | null;
  reviewerRemarks: string | null;
  uploader: string | null;
  canUpload: boolean;
};
export type Completion = {
  hasRequirements: boolean;
  overallPercent: number;
  documentCompletionPercent: number;
  totalRequired: number;
  completedRequired: number;
  missingMandatoryCount: number;
  pendingVerificationCount: number;
  rejectedCount: number;
  submittedCount: number;
  approvedCount: number;
  requiredCount: number;
};
export type DocumentProfile = {
  employee: { id: string; employeeId: string; firstName: string; lastName: string; email: string; department: string | null; designation: string | null };
  planKey?: string | null;
  completion: Completion;
  uploadMaxFileSizeBytes?: number;
  usage?: { documentCount: number; employeeStorageBytes: number; organizationStorageBytes: number; maxDocumentsPerEmployee: number | null; maxStorageMb: number | null };
  documents: DocumentItem[];
};

export async function readApi<T>(response: Response): Promise<T> {
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = typeof body === 'object' && body !== null && 'message' in body ? String((body as { message: unknown }).message) : 'The request could not be completed.';
    throw new Error(message);
  }
  return body as T;
}

export async function fetchDocumentFile(versionId: string, download = false) {
  const response = await apiFetch(`/documents/files/${encodeURIComponent(versionId)}${download ? '?download=true' : ''}`);
  if (!response.ok) await readApi(response);
  return response.blob();
}
