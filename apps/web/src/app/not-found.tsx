import Link from 'next/link';
import { BrandLogo } from '@/components/branding/BrandLogo';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-5 bg-sidebar px-5 text-center text-sidebar-foreground">
      <BrandLogo className="h-14 w-56 rounded-md shadow-sm" />
      <div>
        <h1 className="text-2xl font-semibold">Page not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">The page may have moved or the address may be incorrect.</p>
      </div>
      <Link href="/" className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Return to People Pilot</Link>
    </main>
  );
}
