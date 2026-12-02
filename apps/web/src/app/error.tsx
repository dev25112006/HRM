'use client';

import { BrandLogo } from '@/components/branding/BrandLogo';

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-5 bg-sidebar px-5 text-center text-sidebar-foreground">
      <BrandLogo className="h-14 w-56 rounded-md shadow-sm" />
      <div>
        <h1 className="text-2xl font-semibold">Something went wrong</h1>
        <p className="mt-2 text-sm text-muted-foreground">Please try again. If the problem continues, contact your administrator.</p>
      </div>
      <button type="button" onClick={reset} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Try again</button>
    </main>
  );
}
