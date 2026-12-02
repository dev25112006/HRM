import Image from 'next/image';

/** Platform-level People Pilot logo. Keep the supplied transparent artwork intact. */
export function BrandLogo({
  className = '',
  label = true,
  priority = false,
}: {
  className?: string;
  label?: boolean;
  priority?: boolean;
}) {
  return (
    <span
      className={`relative inline-block shrink-0 ${className}`}
      aria-label={label ? 'People Pilot — HRM & Payroll' : undefined}
      role={label ? 'img' : undefined}
    >
      <Image
        src="/brand/people-pilot-logo.png"
        alt=""
        width={1544}
        height={442}
        priority={priority}
        sizes="(max-width: 768px) 180px, 240px"
        className="block h-full w-full object-contain"
      />
    </span>
  );
}
