'use client';

import {
  IconCheckCircle,
  IconTrendingUp,
  IconTrendingDown,
} from '@/components/ui/icons';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: { label: string; value: number; direction: 'up' | 'down' | 'neutral' };
  variant?: 'default' | 'success' | 'warning' | 'info' | 'danger';
  icon?: React.ComponentType<{ className?: string }>;
  'aria-label'?: string;
}

const accentMap: {
  info: { iconBg: string; iconColor: string };
  success: { iconBg: string; iconColor: string };
  warning: { iconBg: string; iconColor: string };
  danger: { iconBg: string; iconColor: string };
  default: { iconBg: string; iconColor: string };
} = {
  info: { iconBg: 'bg-primary/10', iconColor: 'text-primary' },
  success: { iconBg: 'bg-success/10', iconColor: 'text-success' },
  warning: { iconBg: 'bg-warning/10', iconColor: 'text-warning' },
  danger: { iconBg: 'bg-danger/10', iconColor: 'text-danger' },
  default: { iconBg: 'bg-muted', iconColor: 'text-muted-foreground' },
};

export function StatCard({
  title,
  value,
  subtitle,
  trend,
  variant = 'default',
  icon,
  'aria-label': ariaLabel,
}: StatCardProps) {
  const accent = accentMap[variant] ?? accentMap.default;
  const Icon = icon ?? IconCheckCircle;

  return (
    <section
      className="rounded-xl border border-border bg-card p-5 shadow-card transition-all duration-150 hover:-translate-y-0.5 hover:shadow-card-hover"
      aria-label={ariaLabel ?? `${title}: ${value}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${accent.iconBg} ${accent.iconColor}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      </div>
      {trend && (
        <div className="mt-4 flex items-center gap-1.5 text-xs">
          {trend.direction === 'up' ? (
            <IconTrendingUp className="h-3.5 w-3.5 text-success" aria-hidden="true" />
          ) : trend.direction === 'down' ? (
            <IconTrendingDown className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
          ) : (
            <span className="h-3.5 w-3.5 rounded-full border border-border bg-muted" aria-hidden="true" />
          )}
          <span
            className={`font-medium ${
              trend.direction === 'up'
                ? 'text-success'
                : trend.direction === 'down'
                  ? 'text-danger'
                  : 'text-muted-foreground'
            }`}
          >
            {trend.label}
          </span>
          <span className="text-muted-foreground">{trend.value}%</span>
        </div>
      )}
    </section>
  );
}
