import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { DinoSpeakingScreen, StudentRouteGuard, useResponsive } from '@dinospeak/ui';
import { resolveWebApiUrl } from '../src/apiConfig';

export default function WebSpeakPage() {
  const apiUrl = resolveWebApiUrl();
  const router = useRouter();
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const initialTab =
    tab === 'listening' || tab === 'conversation' || tab === 'progress' || tab === 'pronunciation'
      ? tab
      : undefined;
  const { isDesktop, isTablet } = useResponsive();
  const viewportLabel = isDesktop
    ? 'Desktop Browser'
    : isTablet
      ? 'Tablet Browser'
      : 'Mobile Browser';

  return (
    <StudentRouteGuard onRedirectToLogin={() => router.replace('/')}>
      <DinoSpeakingScreen
        apiUrl={apiUrl}
        platformLabel={`Web (${viewportLabel})`}
        initialTab={initialTab}
        onNavigateHome={() => router.replace('/')}
        onNavigateRegister={() => router.push('/register')}
      />
    </StudentRouteGuard>
  );
}
