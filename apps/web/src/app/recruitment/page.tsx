
'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/http';

interface RecruitmentDashboard {
  jobs: {
    total: number;
    active: number;
  };
  candidates: {
    total: number;
  };
  applications: {
    total: number;
    pending: number;
  };
  interviews: {
    total: number;
    upcoming: number;
  };
}

const EMPTY_DASHBOARD: RecruitmentDashboard = {
  jobs: { total: 0, active: 0 },
  candidates: { total: 0 },
  applications: { total: 0, pending: 0 },
  interviews: { total: 0, upcoming: 0 },
};

const metrics = [
  {
    key: 'jobs',
    label: 'Total Job Openings',
    description: 'All non-archived positions',
    icon: '💼',
    color: 'bg-blue-50 text-blue-700',
    getValue: (data: RecruitmentDashboard) => data.jobs.total,
    getDetail: (data: RecruitmentDashboard) => `${data.jobs.active} active positions`,
  },
  {
    key: 'candidates',
    label: 'Total Candidates',
    description: 'Active candidate profiles',
    icon: '👥',
    color: 'bg-amber-50 text-amber-700',
    getValue: (data: RecruitmentDashboard) => data.candidates.total,
    getDetail: () => 'In your recruitment database',
  },
  {
    key: 'applications',
    label: 'Total Applications',
    description: 'Applications received',
    icon: '📄',
    color: 'bg-amber-50 text-amber-700',
    getValue: (data: RecruitmentDashboard) => data.applications.total,
    getDetail: (data: RecruitmentDashboard) => `${data.applications.pending} awaiting review`,
  },
  {
    key: 'interviews',
    label: 'Total Interviews',
    description: 'Scheduled interview records',
    icon: '📅',
    color: 'bg-emerald-50 text-emerald-700',
    getValue: (data: RecruitmentDashboard) => data.interviews.total,
    getDetail: (data: RecruitmentDashboard) => `${data.interviews.upcoming} upcoming`,
  },
];

export default function RecruitmentPage() {
  const [data, setData] = useState<RecruitmentDashboard>(EMPTY_DASHBOARD);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setError('');
    setRefreshing(true);

    try {
      const response = await apiFetch('/recruitment/dashboard', {
        method: 'GET',
        cache: 'no-store',
      });

      if (response.status === 403) {
        throw new Error(
          'Access denied. Your account needs the recruitment.view.dashboard permission.',
        );
      }

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        const message = Array.isArray(body?.message)
          ? body.message.join(', ')
          : body?.message || `Request failed with status ${response.status}`;

        throw new Error(message);
      }

      const result: RecruitmentDashboard = await response.json();
      setData(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load recruitment dashboard.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Recruitment
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Monitor job openings, candidates, applications and interviews.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadDashboard()}
          disabled={refreshing}
          className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {refreshing ? 'Refreshing...' : '↻ Refresh'}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <p className="text-sm font-semibold text-red-800">
              Could not load recruitment data
            </p>
            <p className="mt-1 text-sm text-red-700">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="shrink-0 rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-100"
          >
            Try again
          </button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <div
            key={metric.key}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                {metric.label}
              </p>
              <span
                className={`flex h-10 w-10 items-center justify-center rounded-xl text-lg ${metric.color}`}
              >
                {metric.icon}
              </span>
            </div>

            <p className="mt-4 text-3xl font-semibold tracking-tight text-slate-900">
              {loading ? '—' : metric.getValue(data).toLocaleString()}
            </p>

            <p className="mt-1 text-xs text-slate-500">
              {loading ? 'Loading...' : metric.getDetail(data)}
            </p>
          </div>
        ))}
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Recruitment Overview
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Current recruitment activity for your organization.
            </p>
          </div>
          <span className="mt-2 w-fit rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 sm:mt-0">
            Live dashboard
          </span>
        </div>

        <div className="mt-5 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
          <div className="rounded-lg bg-slate-50 p-4">
            <p className="text-sm text-slate-500">Active Job Openings</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">
              {loading ? '—' : data.jobs.active}
            </p>
          </div>

          <div className="rounded-lg bg-slate-50 p-4">
            <p className="text-sm text-slate-500">Applications Awaiting Review</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">
              {loading ? '—' : data.applications.pending}
            </p>
          </div>

          <div className="rounded-lg bg-slate-50 p-4">
            <p className="text-sm text-slate-500">Upcoming Interviews</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">
              {loading ? '—' : data.interviews.upcoming}
            </p>
          </div>

          <div className="rounded-lg bg-slate-50 p-4">
            <p className="text-sm text-slate-500">Active Candidates</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">
              {loading ? '—' : data.candidates.total}
            </p>
          </div>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { href: '/recruitment/jobs', label: 'Job postings', detail: 'Create, publish, share, and measure job links' },
          { href: '/recruitment/candidates', label: 'Candidates', detail: 'Manage candidate profiles' },
          { href: '/recruitment/applications', label: 'Applications', detail: 'Review pipeline and stage history' },
          { href: '/recruitment/interviews', label: 'Interviews', detail: 'Schedule interviews and record feedback' },
          { href: '/recruitment/offers', label: 'Offers', detail: 'Create offers and track decisions' },
        ].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-blue-300 hover:bg-blue-50"
          >
            <p className="font-medium text-slate-900">{item.label}</p>
            <p className="mt-1 text-sm text-slate-500">{item.detail}</p>
          </Link>
        ))}
      </section>

      <p className="text-xs text-slate-400">
        Recruitment metrics are retrieved from the connected HRM backend.
      </p>
    </div>
  );
}
