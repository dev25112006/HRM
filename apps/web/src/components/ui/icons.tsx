'use client';

import type { SVGProps } from 'react';

/**
 * Inline SVG icon library.
 *
 * No external icon dependency is installed in this project, so icons are
 * implemented as inline SVG components. Every icon forwards `className` and
 * standard SVG props. Decorative icons receive `aria-hidden="true"` and
 * `focusable="false"`.
 */
export function IconDashboard(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-9M3 7V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v2M12 12V5M3 7h9l2 3-2 3H3" />
    </svg>
  );
}

export function IconEmployees(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M16 3.13A4 4 0 0 1 20.21 5l-1.2 4.8a2 2 0 0 1-1.79 2.3l-3.26.65a2 2 0 0 1-2 0l-3.26-.65a2 2 0 0 1-1.79-2.3L3.79 5A4 4 0 0 1 7 3.13M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M9 21h6" />
    </svg>
  );
}

export function IconAttendance(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 21h6c2.214 0 3.247 0 3.943-.326a1 1 0 0 0 .645-.645A19.6 19.6 0 0 0 20 13v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2a19.6 19.6 0 0 0 .596 6.029 1 1 0 0 0 .645.645A19.5 19.5 0 0 0 9 21zM7 11V7a4 4 0 0 1 4-4h0a4 4 0 0 1 4 4v4" />
    </svg>
  );
}

export function IconLeave(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h4l-2.5-5M5 19h14M7 14l2-4M17 14l-2-4" />
    </svg>
  );
}

export function IconPayroll(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM7 20a2 2 0 1 1 0-4 2 2 0 0 1 0 4z" />
    </svg>
  );
}

export function IconRecruitment(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7M16 11v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4M12 18h.01" />
    </svg>
  );
}

export function IconVendors(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m8 12 2.2 2.2a2 2 0 0 0 2.8 0l4-4M3 9l4-4 4 2-5 7-3-2m18-3-4-4-4 2 5 7 3-2M9 7l2-2a2 2 0 0 1 2 0l2 1m-8 9-1 1a1.5 1.5 0 0 0 2 2l1-1m1-1-1.5 1.5a1.5 1.5 0 0 0 2 2L14 18m0-1-1 1a1.5 1.5 0 0 0 2 2l1-1" />
    </svg>
  );
}

export function IconReports(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7m16 0v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7M16 7v13M8 7v13" />
    </svg>
  );
}

export function IconSettings(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 0 0-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 0 0-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 0 0-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 0 0-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 0 0 1.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" />
    </svg>
  );
}

export function IconSearch(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <circle cx="11" cy="11" r="8" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} />
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m21 21-4.3-4.3" />
    </svg>
  );
}

export function IconBell(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13 19V7m5 12V7" />
    </svg>
  );
}

export function IconChevronDown(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m19 9l-5 5-5-5" />
    </svg>
  );
}

export function IconChevronRight(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m9 5 5 5-5 5" />
    </svg>
  );
}

export function IconLogOut(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12h-9" />
    </svg>
  );
}

export function IconUser(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2M3 3v2a6 6 0 0 0 6 6h1a6 6 0 0 0 6-6V3M16 16.2A4.5 4.5 0 0 1 18.5 20.5H15" />
    </svg>
  );
}

export function IconArrowRight(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m5 12 7-7 7 7" />
    </svg>
  );
}

export function IconMoreHorizontal(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <circle cx="12" cy="12" r="1" fill="currentColor" />
      <circle cx="17" cy="12" r="1" fill="currentColor" />
      <circle cx="7" cy="12" r="1" fill="currentColor" />
    </svg>
  );
}

export function IconCheckCircle(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M22 11.08V12a10 10 0 1 1-5.93-9.14M5 12h.01M22 4a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM12 20c-4.411 0-8-3.589-8-8s3.589-8 8-8 8 3.589 8 8-3.589 8-8 8z" />
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m9 11 2 2 4-4" />
    </svg>
  );
}

export function IconTrendingUp(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12a9 9 0 0 1 9 9m9-9a9 9 0 0 1-9-9m9 9h.01M21 12a9 9 0 1 1-11.194-7.545l4.194 4.194 2.829-2.829a1 1 0 0 1 1.414 0l3 3a1 1 0 0 1 0 1.414l-3.536 3.536A1 1 0 0 1 21 12z" />
    </svg>
  );
}

export function IconTrendingDown(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12a9 9 0 0 1 9-9m9 9a9 9 0 0 1-9 9m9-9h-.01M3 12a9 9 0 0 0 9 9m9-9a9 9 0 0 0-9-9m10 11h.01M12 20a7 7 0 0 0-2.121-.293l-3.536-3.536a1 1 0 0 1-1.414-1.414l3-3a1 1 0 0 1 1.414 1.414l2.829 2.829 4.194-4.194A9 9 0 1 0 21 12z" />
    </svg>
  );
}

export function IconClock(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} />
      <polyline points="12 6 12 12 16 14" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} />
    </svg>
  );
}

export function IconBuilding(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M3 10v9h18v-9M3 10V5l9 6 9-6v5M4 14h16v7H4z" />
    </svg>
  );
}

export function IconPercent(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 11h4l3 3m0 0l-3 3m3-3H9m9 3h-4l-3-3M5 11H1l3 3m0 0l-3 3m3-3H9" />
    </svg>
  );
}

export function IconMail(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2zM22 6l-10 7L2 6z" />
    </svg>
  );
}

export function IconBellOff(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.73 21a2 2 0 0 1-3.46 0M18.6 4.741A7 7 0 0 1 21 11.5c0 1.01-.113 1.993-.33 2.95M7.5 6.271a10 10 0 0 1 12.816 0M10 17a7 7 0 0 0 3.46 0M6 17a4 4 0 0 1 8 0v1a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2zM16 17v1a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2v-1M13 19a2 2 0 0 1-4 0M6.864 6.864L3 3m15.3 15.3L21 21M13 21l-.001-.001a3 3 0 0 1-4.242-4.242L3 3" />
    </svg>
  );
}
export function IconCurrency(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
    </svg>
  );
}

export function IconMenu(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  );
}

export function IconSun(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth={2} />
      <path stroke="currentColor" strokeLinecap="round" strokeWidth={2} d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

export function IconMoon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

export function IconPanelLeft(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <rect x="3" y="4" width="18" height="16" rx="2" stroke="currentColor" strokeWidth={2} />
      <path stroke="currentColor" strokeLinecap="round" strokeWidth={2} d="M9 4v16" />
    </svg>
  );
}

export function IconX(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 6L6 18M6 6l12 12" />
    </svg>
  );
}

export function IconCheck(props: SVGProps<SVGSVGElement>) {
  return (
    <svg role="img" aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
    </svg>
  );
}

