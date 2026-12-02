'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { fetchMe } from '@/lib/auth';
import { BrandLogo } from '@/components/branding/BrandLogo';

export default function HomePage() {
  const router = useRouter();
  useEffect(() => {
    let active = true;
    void fetchMe().then((user) => {
      if (!active) return;
      const destination: Record<string, string> = {
        platform_admin: '/platform',
        org_admin: '/dashboard',
        hr_manager: '/hr/dashboard',
        employee: '/employee/dashboard',
      };
      router.replace(destination[user.role ?? ''] ?? '/login');
    }).catch(() => {
      if (active) router.replace('/login');
    });
    return () => { active = false; };
  }, [router]);
  return <main className="flex min-h-screen flex-col items-center justify-center gap-5 bg-sidebar text-sm text-sidebar-foreground" aria-live="polite"><BrandLogo className="h-14 w-56 rounded-md shadow-sm" priority /><span>Opening your workspace…</span></main>;
}
