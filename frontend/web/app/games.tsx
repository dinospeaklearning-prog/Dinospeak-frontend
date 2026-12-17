import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { DinoGamesRewardsScreen, StudentRouteGuard, useResponsive } from '@dinospeak/ui';
import { resolveWebApiUrl } from '../src/apiConfig';

export default function WebGamesPage() {
  const apiUrl = resolveWebApiUrl();
  const router = useRouter();
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const initialTab =
    tab === 'badges' || tab === 'shop' || tab === 'progress' || tab === 'games'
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
      <DinoGamesRewardsScreen
        apiUrl={apiUrl}
        platformLabel={`Web (${viewportLabel})`}
        initialTab={initialTab}
        onNavigateHome={() => router.replace('/')}
        onNavigateRegister={() => router.push('/register')}
      />
    </StudentRouteGuard>
  );
}
