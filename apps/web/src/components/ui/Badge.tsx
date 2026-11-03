import type { ReactNode } from 'react';

export function Badge({
  className = '',
  variant = 'default',
  children,
}: {
  variant?: 'default' | 'success' | 'warning' | 'info' | 'danger';
  className?: string;
  children: ReactNode;
}) {
  const variants: Record<string, string> = {
    default: 'inline-flex items-center rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground',
    success: 'inline-flex items-center rounded-full border border-success/20 bg-success/10 px-2.5 py-0.5 text-xs font-medium text-success',
    warning: 'inline-flex items-center rounded-full border border-warning/20 bg-warning/10 px-2.5 py-0.5 text-xs font-medium text-warning',
    info: 'inline-flex items-center rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary',
    danger: 'inline-flex items-center rounded-full border border-danger/20 bg-danger/10 px-2.5 py-0.5 text-xs font-medium text-danger',
  };

  return <span className={`${variants[variant]} ${className}`}>{children}</span>;
}
