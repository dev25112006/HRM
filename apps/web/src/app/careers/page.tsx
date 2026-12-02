import type { Metadata } from 'next';
import CareersClient from './CareersClient';

export const metadata: Metadata = {
  title: 'Careers | PeoplePilot',
  description: 'Explore open roles from organizations hiring through PeoplePilot.',
  alternates: { canonical: '/careers' },
  openGraph: { title: 'Careers | PeoplePilot', description: 'Explore open roles from organizations hiring through PeoplePilot.' },
};

export default function CareersPage() { return <CareersClient />; }
