'use client';


import Link from 'next/link';

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="text-xl font-bold text-blue-600">People Pilot</div>
          <nav className="hidden gap-6 text-sm font-medium text-slate-600 md:flex">
            <Link href="/" className="hover:text-blue-600">Home</Link>
            <Link href="/features" className="hover:text-blue-600">Features</Link>
            <Link href="/pricing" className="hover:text-blue-600">Pricing</Link>
            <Link href="/contact" className="hover:text-blue-600 active">Contact</Link>
          </nav>
          <div className="flex gap-3">
            <Link href="/login" className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium">
              Login
            </Link>
            <Link href="/book-demo" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white">
              Book Demo
            </Link>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-6 py-24">
        <div className="max-w-md mx-auto">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 mb-6">Contact Us</h2>`r`n`r`n`r`n`r`n<div className="space-y-4">
            <a href="mailto:contact@myrhrm.com" className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"/></svg>
              Email Us
            </a>

            <a href="tel:+15551234567" className="flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a2 2 0 011.66 3.01l-2.25 2.25a2 2 0 01-2.83 0L3 5zM5 13a2 2 0 012-2h3.28a2 2 0 011.66 3.01l-2.25 2.25a2 2 0 01-2.83 0L5 13zm4 0a2 2 0 012-2h.28a2 2 0 01.42 1.08l1.5 1.5a2 2 0 01-2.83 0L9 13zm4 0a2 2 0 012-2h.28a2 2 0 01.42 1.08l1.5 1.5a2 2 0 01-2.83 0L13 13z"/></svg>
              Call Us
            </a>

            <Link href="/login" className="flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:text-blue-600 hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7l-4 4-4-4m0 0l6 6m-6-6l6-6"/></svg>
              Login
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white py-10">
        <div className="mx-auto max-w-7xl px-6 text-sm text-slate-500">
          <p>People Pilot - Cloud-hosted human resource management.</p>
          <div className="mt-3 flex gap-4">
            <Link href="/features" className="hover:text-blue-600">Features</Link>
            <Link href="/pricing" className="hover:text-blue-600">Pricing</Link>
            <Link href="/contact" className="hover:text-blue-600">Contact</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}






