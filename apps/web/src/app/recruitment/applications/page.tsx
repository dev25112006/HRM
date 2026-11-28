'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/http';

interface Candidate { id: string; firstName: string; lastName: string; }
interface Job { id: string; title: string; }
interface Application {
  id: string;
  stage: string;
  candidate: Candidate;
  jobOpening: Job;
  stageHistory: Array<{ id: string; fromStage: string | null; toStage: string; createdAt: string }>;
}

const nextStages: Record<string, string[]> = {
  APPLIED: ['SCREENING', 'REJECTED', 'WITHDRAWN'],
  SCREENING: ['SHORTLISTED', 'REJECTED', 'WITHDRAWN'],
  SHORTLISTED: ['INTERVIEW', 'REJECTED', 'WITHDRAWN'],
  INTERVIEW: ['SELECTED', 'REJECTED', 'WITHDRAWN'],
  SELECTED: ['OFFER_RELEASED', 'REJECTED', 'WITHDRAWN'],
  OFFER_RELEASED: ['HIRED', 'REJECTED', 'WITHDRAWN'],
};

function responseMessage(body: unknown, fallback: string) {
  if (typeof body === 'object' && body !== null && 'message' in body) {
    const message = (body as { message?: unknown }).message;
    if (typeof message === 'string') return message;
    if (Array.isArray(message)) return message.join(', ');
  }
  return fallback;
}

export default function RecruitmentApplicationsPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [candidateId, setCandidateId] = useState('');
  const [jobOpeningId, setJobOpeningId] = useState('');
  const [stageChoice, setStageChoice] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const responses = await Promise.all([
        apiFetch('/recruitment/applications'),
        apiFetch('/recruitment/candidates?page=1&pageSize=100'),
        apiFetch('/recruitment/job-openings?isArchived=false'),
      ]);
      const bodies: unknown[] = await Promise.all(responses.map((response) => response.json()));
      const failed = responses.findIndex((response) => !response.ok);
      if (failed >= 0) throw new Error(responseMessage(bodies[failed], `Request failed (${responses[failed]?.status})`));
      setApplications(bodies[0] as Application[]);
      setCandidates((bodies[1] as { items: Candidate[] }).items);
      setJobs((bodies[2] as { items: Job[] }).items);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load recruitment applications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function createApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await apiFetch('/recruitment/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ candidateId, jobOpeningId }),
      });
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(responseMessage(body, `Request failed (${response.status})`));
      setCandidateId('');
      setJobOpeningId('');
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to create application.');
    } finally {
      setBusy(false);
    }
  }

  async function moveStage(applicationId: string, stage: string) {
    if (!stage) return;
    const rejectionReason = stage === 'REJECTED' ? window.prompt('Enter a rejection reason') : undefined;
    if (stage === 'REJECTED' && !rejectionReason?.trim()) return;
    setBusy(true);
    setError('');
    try {
      const response = await apiFetch(`/recruitment/applications/${applicationId}/stage`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stage, rejectionReason }),
      });
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(responseMessage(body, `Request failed (${response.status})`));
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to update application stage.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">Applications</h1>
        <p className="mt-1 text-sm text-slate-500">Track organization-scoped applications and their stage history.</p>
      </header>
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <form onSubmit={createApplication} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-3">
        <label className="grid gap-1 text-sm">Candidate
          <select required value={candidateId} onChange={(event) => setCandidateId(event.target.value)} className="rounded-md border px-3 py-2">
            <option value="">Select candidate</option>
            {candidates.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.firstName} {candidate.lastName}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">Job opening
          <select required value={jobOpeningId} onChange={(event) => setJobOpeningId(event.target.value)} className="rounded-md border px-3 py-2">
            <option value="">Select opening</option>
            {jobs.map((job) => <option key={job.id} value={job.id}>{job.title}</option>)}
          </select>
        </label>
        <button disabled={busy || !candidates.length || !jobs.length} className="self-end rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
          Create application
        </button>
      </form>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? <p className="p-5 text-sm text-slate-500">Loading applications…</p> : applications.length === 0 ? (
          <p className="p-5 text-sm text-slate-500">No applications found.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {applications.map((application) => (
              <li key={application.id} className="space-y-3 p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-medium text-slate-900">{application.candidate.firstName} {application.candidate.lastName}</p>
                    <p className="text-sm text-slate-500">{application.jobOpening.title} · {application.stage.replaceAll('_', ' ')}</p>
                  </div>
                  {(nextStages[application.stage]?.length ?? 0) > 0 && (
                    <div className="flex gap-2">
                      <select
                        aria-label="Next application stage"
                        value={stageChoice[application.id] ?? ''}
                        onChange={(event) => setStageChoice((current) => ({ ...current, [application.id]: event.target.value }))}
                        className="rounded-md border px-2 py-1.5 text-sm"
                      >
                        <option value="">Move to…</option>
                        {nextStages[application.stage]?.map((stage) => <option key={stage} value={stage}>{stage.replaceAll('_', ' ')}</option>)}
                      </select>
                      <button disabled={busy || !stageChoice[application.id]} onClick={() => void moveStage(application.id, stageChoice[application.id] ?? '')} className="rounded-md border px-3 py-1.5 text-sm disabled:opacity-50">
                        Update
                      </button>
                    </div>
                  )}
                </div>
                <ol className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                  {application.stageHistory.map((entry) => (
                    <li key={entry.id}>{entry.toStage.replaceAll('_', ' ')} · {new Date(entry.createdAt).toLocaleDateString()}</li>
                  ))}
                </ol>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
