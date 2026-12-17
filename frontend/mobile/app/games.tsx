import React from 'react';
import { Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { DinoGamesRewardsScreen, StudentRouteGuard } from '@dinospeak/ui';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000/api/v1';

export default function MobileGamesPage() {
  const router = useRouter();
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const initialTab =
    tab === 'badges' || tab === 'shop' || tab === 'progress' || tab === 'games'
      ? tab
      : undefined;

  return (
    <StudentRouteGuard onRedirectToLogin={() => router.replace('/')}>
      <DinoGamesRewardsScreen
        apiUrl={API_URL}
        platformLabel={`Mobile (${Platform.OS.toUpperCase()})`}
        initialTab={initialTab}
        onNavigateHome={() => router.replace('/')}
        onNavigateRegister={() => router.push('/register')}
      />
    </StudentRouteGuard>
  );
}
