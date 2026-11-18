import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

export function useOnboardingProgress() {
  const [step, setStep] = useState(1);
  const [progress, setProgress] = useState<Record<string, unknown>>({});
  const router = useRouter();

  const updateStep = (newStep: number, data?: Record<string, unknown>) => {
    setStep(newStep);
    if (data) setProgress({ ...progress, ...data });
  };

  const completeOnboarding = async () => {
    try {
      await fetch('/api/auth/onboarding-complete', {
        method: 'POST',
        credentials: 'include',
      });
      router.push('/dashboard');
    } catch (error) {
      console.error('Failed to complete onboarding', error);
    }
  };

  return { step, progress, updateStep, completeOnboarding };
}