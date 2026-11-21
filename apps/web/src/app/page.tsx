'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { fetchMe } from '@/lib/auth';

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
  return <main className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600 dark:bg-slate-950 dark:text-slate-300" aria-live="polite">Opening People Pilot…</main>;
}
