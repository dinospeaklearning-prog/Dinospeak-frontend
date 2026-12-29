import React, { useEffect } from 'react';
import { useAdvertisementEngine } from './ads/DinoAdvertisementContext';
import { useStudentAuth } from '../theme/StudentAuthContext';

export interface StudentRouteGuardProps {
  onRedirectToLogin: () => void;
  children: React.ReactNode;
}

export function StudentRouteGuard({
  onRedirectToLogin,
  children,
}: StudentRouteGuardProps) {
  const { hydrated, sessionToken } = useStudentAuth();
  const adEngine = useAdvertisementEngine();

  useEffect(() => {
    if (hydrated && !sessionToken) {
      onRedirectToLogin();
    }
  }, [hydrated, sessionToken, onRedirectToLogin]);

  useEffect(() => {
    if (!hydrated || !sessionToken || !adEngine) return;
    const t = setTimeout(() => {
      adEngine.notifyEligibleTransition('page_nav');
    }, 300);
    return () => clearTimeout(t);
  }, [adEngine, hydrated, sessionToken]);

  if (!hydrated || !sessionToken) {
    return null;
  }

  return <>{children}</>;
}
