import React from 'react';
import { useRouter } from 'expo-router';
import { DinoRegistrationScreen, useResponsive } from '@dinospeak/ui';
import { resolveWebApiUrl } from '../src/apiConfig';

export default function WebRegisterPage() {
  const apiUrl = resolveWebApiUrl();
  const router = useRouter();
  const { isDesktop, isTablet } = useResponsive();
  const viewportLabel = isDesktop
    ? 'Desktop Browser'
    : isTablet
      ? 'Tablet Browser'
      : 'Mobile Browser';

  return (
    <DinoRegistrationScreen
      apiUrl={apiUrl}
      platformLabel={`Web (${viewportLabel})`}
      onNavigateHome={() => router.replace('/')}
    />
  );
}
