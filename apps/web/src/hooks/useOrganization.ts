import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/http';

type CurrentSubscription = {
  subscription: null | {
    id: string;
    organizationId: string;
    status: string;
    startsAt: string;
    expiresAt: string | null;
    plan: { key: string; name: string; description: string | null };
  };
  usage: null | { employeeCount: number; employeeLimit: number | null; isWithinLimit: boolean };
  daysRemaining: number | null;
};

async function fetchCurrent(): Promise<CurrentSubscription> {
  const response = await apiFetch('/subscriptions/current');
  if (!response.ok) throw new Error(response.status === 404 ? 'Subscription information is unavailable' : 'Could not load subscription information');
  return response.json() as Promise<CurrentSubscription>;
}

export function useOrganizationSubscription() {
  const [data, setData] = useState<CurrentSubscription | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    setIsLoading(true);
    try {
      setData(await fetchCurrent());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load subscription information');
    } finally {
      setIsLoading(false);
    }
  }, []);
  useEffect(() => {
    void reload();
    const timer = window.setInterval(() => void reload(), 5 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [reload]);
  return { data: data ? { data: { subscription: data.subscription, plan: data.subscription?.plan, usage: data.usage }, daysRemaining: data.daysRemaining } : null, isLoading, error, reload };
}

export function useOrganizationUsage() {
  const [data, setData] = useState<CurrentSubscription | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let mounted = true;
    const reload = async () => {
      try {
        const result = await fetchCurrent();
        if (mounted) { setData(result); setError(null); }
      } catch (err) {
        if (mounted) setError(err instanceof Error ? err.message : 'Could not load subscription usage');
      } finally {
        if (mounted) setIsLoading(false);
      }
    };
    void reload();
    const timer = window.setInterval(() => void reload(), 5 * 60 * 1000);
    return () => { mounted = false; window.clearInterval(timer); };
  }, []);
  return { data: data ? { data: { usage: data.usage } } : null, isLoading, error };
}
