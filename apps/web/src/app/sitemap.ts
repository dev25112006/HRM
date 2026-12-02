import type { MetadataRoute } from 'next';

const api = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, '') ?? 'http://localhost:4000';
const site = (process.env.NEXT_PUBLIC_APP_URL ?? process.env.NEXT_PUBLIC_URL)?.replace(/\/$/, '') ?? 'http://localhost:3000';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${site}/careers`, changeFrequency: 'hourly', priority: 0.8 },
  ];
  try {
    const response = await fetch(`${api}/public/jobs/sitemap`, { next: { revalidate: 300 } });
    if (!response.ok) return staticRoutes;
    const jobs = await response.json() as Array<{ slug: string; publishedAt?: string; organization: { slug: string } }>;
    return [...staticRoutes, ...jobs.map((job) => ({ url: `${site}/jobs/${encodeURIComponent(job.organization.slug)}/${encodeURIComponent(job.slug)}`, lastModified: job.publishedAt ? new Date(job.publishedAt) : new Date(), changeFrequency: 'weekly' as const, priority: 0.7 }))];
  } catch {
    return staticRoutes;
  }
}
