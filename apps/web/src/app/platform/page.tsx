'use client';

import { useEffect, useState } from 'react';
import * as P from '@/lib/platform';

export default function PlatformDashboardPage() {
  const [overview, setOverview] = useState<P.PlatformOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        setOverview(await P.fetchPlatformOverview());
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load platform overview');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <div className="text-sm text-slate-500">Loading platform overview...</div>;
  if (error) return <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>;
  if (!overview) return null;

  const cards = [
    ['Total organizations', overview.totalOrganizations],
    ['Active organizations', overview.activeOrganizations],
    ['Suspended organizations', overview.suspendedOrganizations],
    ['Pending demo requests', overview.pendingDemoRequests],
    ['Active subscriptions', overview.activeSubscriptions],
    ['Available plans', overview.availablePlans],
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Platform dashboard</h1>
        <p className="mt-1 text-sm text-slate-500">Overview of organizations, subscriptions and platform activity.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(([label, value]) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{label}</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
          <h2 className="mb-4 text-base font-semibold text-slate-900">Recent organizations</h2>
          {overview.recentOrganizations.length === 0 ? (
            <p className="text-sm text-slate-500">No organizations yet.</p>
          ) : (
            <div className="space-y-3">
              {overview.recentOrganizations.map((org) => (
                <div key={org.id} className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{org.name}</p>
                    <p className="text-xs text-slate-500">{org.slug} - {org._count?.memberships ?? 0} members</p>
                  </div>
                  <span className="text-xs font-medium text-slate-500">{org.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
          <h2 className="mb-4 text-base font-semibold text-slate-900">Recent demo requests</h2>
          {overview.recentDemoRequests.length === 0 ? (
            <p className="text-sm text-slate-500">No demo requests yet.</p>
          ) : (
            <div className="space-y-3">
              {overview.recentDemoRequests.map((request) => (
                <div key={request.id} className="rounded-lg border border-slate-100 px-3 py-2">
                  <p className="text-sm font-medium text-slate-900">{request.name} - {request.company}</p>
                  <p className="text-xs text-slate-500">{request.email} - {request.status}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
        <h2 className="mb-4 text-base font-semibold text-slate-900">Recent platform activity</h2>
        {overview.recentActivities.length === 0 ? (
          <p className="text-sm text-slate-500">No platform activity yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr><th className="px-4 py-3">Action</th><th className="px-4 py-3">Entity</th><th className="px-4 py-3">Entity ID</th><th className="px-4 py-3">Time</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {overview.recentActivities.map((activity) => (
                  <tr key={activity.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">{activity.action}</td>
                    <td className="px-4 py-3">{activity.entityType}</td>
                    <td className="px-4 py-3">{activity.entityId}</td>
                    <td className="px-4 py-3">{activity.createdAt.slice(0, 19).replace('T', ' ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
        <h2 className="mb-2 text-base font-semibold text-slate-900">Analytics</h2>
        <p className="text-sm text-slate-500">Historical analytics and subscription distribution are not available from the current platform API. This section intentionally avoids fabricated metrics.</p>
      </div>
    </div>
  );
}
