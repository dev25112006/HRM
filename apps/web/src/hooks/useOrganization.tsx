import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/http';

export type OrganizationSubscriptionData = {
  id: string;
  organizationId: string;
  status: 'ACTIVE' | 'TRIAL' | 'PAST_DUE' | 'CANCELED' | 'UNPAID';
  planKey?: string;
  planName?: string;
  startedAt: string;
  trialDaysRemaining?: number;
  currentPeriodEnd?: string;
  cancelAtPeriodEnd?: boolean;
};

export type OrganizationUsageData = {
  id: string;
  organizationId: string;
  employeeCount: number;
  employeeLimit: number | null;
  isWithinLimit: boolean;
  createdAt: string;
};

export function useOrganizationSubscription(orgId?: string) {
  const [data, setData] = useState<OrganizationSubscriptionData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) {
      setData(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    apiFetch(`/subscriptions/${orgId}`).then(
      (res) => res.json().then((json) => {
        setData({
          id: json.id,
          organizationId: json.organizationId,
          status: json.status,
          planKey: json.planKey,
          planName: json.planName,
          startedAt: json.startedAt,
          trialDaysRemaining: json.trialDaysRemaining,
          currentPeriodEnd: json.currentPeriodEnd,
          cancelAtPeriodEnd: json.cancelAtPeriodEnd,
        });
        setIsLoading(false);
      }).catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to fetch subscription');
        setIsLoading(false);
      })
    );
  }, [orgId]);

  return { data, isLoading, error };
}

export function useOrganizationUsage(orgId?: string) {
  const [data, setData] = useState<OrganizationUsageData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) {
      setData(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    apiFetch(`/subscriptions/${orgId}`).then(
      (res) => res.json().then((json) => {
        setData({
          id: json.id,
          organizationId: json.organizationId,
          employeeCount: json.employeeCount ?? 0,
          employeeLimit: json.employeeLimit ?? null,
          isWithinLimit: json.isWithinLimit ?? true,
          createdAt: json.createdAt,
        });
        setIsLoading(false);
      }).catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to fetch usage');
        setIsLoading(false);
      })
    );
  }, [orgId]);

  return { data, isLoading, error };
}