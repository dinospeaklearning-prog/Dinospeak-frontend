import React, { useEffect } from 'react';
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

  useEffect(() => {
    if (hydrated && !sessionToken) {
      onRedirectToLogin();
    }
  }, [hydrated, sessionToken, onRedirectToLogin]);

  if (!hydrated || !sessionToken) {
    return null;
  }

  return <>{children}</>;
}
