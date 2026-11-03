'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DataTable } from '@/components/ui/DataTable';
import { MOCK_APPROVALS, type MockApproval } from '@/lib/mockData';

export function PendingApprovals() {
  const [items, setItems] = useState<MockApproval[]>(MOCK_APPROVALS.map((a) => ({ ...a })));

  const update = (id: string, status: 'approved' | 'rejected') => {
    setItems((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)));
  };

  const pending = items.filter((a) => a.status === 'pending');

  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-card">
      <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">Pending approvals</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Review leave, expense and work requests. Demo interactions only.
          </p>
        </div>
        <Badge variant="warning">{pending.length} pending</Badge>
      </div>

      <DataTable
        data={items}
        columns={[
          { key: 'employee', header: 'Employee', cell: (r) => <span className="font-medium">{String(r.employee)}</span> },
          { key: 'requestType', header: 'Request type' },
          { key: 'submittedDate', header: 'Submitted' },
          {
            key: 'status',
            header: 'Status',
            cell: (r) => {
              const s = String(r.status);
              if (s === 'approved') return <Badge variant="success">{s}</Badge>;
              if (s === 'rejected') return <Badge variant="danger">{s}</Badge>;
              return <Badge variant="warning">{s}</Badge>;
            },
          },
          {
            key: 'actions',
            header: 'Review',
            cell: (r) =>
              r.status === 'pending' ? (
                <div className="flex gap-2">
                  <Button size="sm" variant="solid" onClick={() => update(String(r.id), 'approved')}>
                    Approve
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => update(String(r.id), 'rejected')}>
                    Reject
                  </Button>
                </div>
              ) : (
                <span className="text-xs text-muted-foreground">Resolved</span>
              ),
          },
        ]}
        emptyState={<div className="px-4 py-8 text-center text-sm text-muted-foreground">No approvals.</div>}
      />

      <p className="mt-4 text-xs text-muted-foreground">
        Demo approval fixtures. No backend data is modified.
      </p>
    </section>
  );
}
