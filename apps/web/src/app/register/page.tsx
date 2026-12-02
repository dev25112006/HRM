import Link from 'next/link';
import { BrandLogo } from '@/components/branding/BrandLogo';

export default function RegisterPage() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-sidebar px-5 py-4">
        <div className="mx-auto max-w-xl"><Link href="/" aria-label="People Pilot home"><BrandLogo className="h-12 w-48" /></Link></div>
      </header>
      <section className="mx-auto mt-12 max-w-xl rounded-2xl border bg-white p-8 shadow-sm">
        <h1 className="mt-6 text-3xl font-bold">Create your HRM workspace</h1>
        <p className="mt-3 text-slate-600">Choose a plan and enter your organization and owner details. After verified payment, a Platform Admin prepares your organization and creates its primary admin account. No account is created through public self-registration.</p>
        <Link href="/checkout" className="mt-7 inline-flex rounded-lg bg-blue-700 px-5 py-3 font-medium text-white">View plans and continue</Link>
        <p className="mt-6 text-sm text-slate-600">Already have an account? <Link href="/login" className="text-blue-700 underline">Sign in</Link></p>
      </section>
    </main>
  );
}
