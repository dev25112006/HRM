import type { Metadata } from 'next';
import JobDetailClient from './JobDetailClient';

const api = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, '') ?? 'http://localhost:4000';
const site = (process.env.NEXT_PUBLIC_APP_URL ?? process.env.NEXT_PUBLIC_URL)?.replace(/\/$/, '') ?? 'http://localhost:3000';

type JobMeta = { title: string; description?: string; organization: { name: string }; location?: string };
export async function generateMetadata({ params }: { params: Promise<{ organizationSlug: string; jobSlug: string }> }): Promise<Metadata> {
  const { organizationSlug, jobSlug } = await params;
  const canonical = `${site}/jobs/${encodeURIComponent(organizationSlug)}/${encodeURIComponent(jobSlug)}`;
  try {
    const response = await fetch(`${api}/public/jobs/${encodeURIComponent(organizationSlug)}/${encodeURIComponent(jobSlug)}/metadata`, { next: { revalidate: 60 } });
    if (!response.ok) throw new Error('Not found');
    const job = await response.json() as JobMeta;
    const title = `${job.title} at ${job.organization.name} | PeoplePilot Careers`;
    const description = [job.description?.slice(0, 150), job.location].filter(Boolean).join(' · ') || `Apply for ${job.title} at ${job.organization.name}.`;
    return { title, description, alternates: { canonical }, openGraph: { type: 'website', title, description, url: canonical, siteName: 'PeoplePilot Careers' }, twitter: { card: 'summary', title, description }, robots: { index: true, follow: true } };
  } catch {
    return { title: 'Open position | PeoplePilot Careers', alternates: { canonical }, robots: { index: false, follow: false } };
  }
}

export default function PublicJobPage() { return <JobDetailClient />; }
