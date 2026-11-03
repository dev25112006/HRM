'use client';

import { Badge } from '@/components/ui/Badge';
import { MOCK_AI_INSIGHTS } from '@/lib/mockData';

const severityVariant: Record<string, 'warning' | 'info' | 'danger'> = {
  warning: 'warning',
  info: 'info',
  danger: 'danger',
};

export function AiInsights() {
  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-card">
      <div className="mb-5 flex items-start justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">AI workforce insights</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Sample, demo-generated observations for HR review.
          </p>
        </div>
        <Badge variant="info">Demo insights</Badge>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {MOCK_AI_INSIGHTS.map((insight) => (
          <div key={insight.id} className="rounded-lg border border-border bg-muted/30 p-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground">{insight.title}</h3>
              <Badge variant={severityVariant[insight.severity] ?? 'info'}>
                {insight.severity}
              </Badge>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">{insight.description}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        Insights are illustrative samples. No actual AI integration is connected.
      </p>
    </section>
  );
}
