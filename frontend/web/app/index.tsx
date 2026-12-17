import React from 'react';
import { useRouter } from 'expo-router';
import { DinoFoundationDashboard, useResponsive } from '@dinospeak/ui';
import { resolveWebApiUrl } from '../src/apiConfig';

export default function WebHomeScreen() {
  const apiUrl = resolveWebApiUrl();
  const router = useRouter();
  const { isDesktop, isTablet } = useResponsive();
  const viewportLabel = isDesktop
    ? 'Desktop Browser'
    : isTablet
      ? 'Tablet Browser'
      : 'Mobile Browser';

  return (
    <DinoFoundationDashboard
      platformLabel={`Web (${viewportLabel})`}
      introHeading="DinoSpeak Web Foundation"
      introDescription="Built with Expo Web, React Native Web, Expo Router, TypeScript, and the shared DinoSpeak design system for responsive desktop, tablet, and mobile browsers."
      apiUrl={apiUrl}
      onNavigateRegister={() => router.push('/register')}
      onNavigateLearn={() => router.push('/learn')}
      onNavigateTutor={() => router.push('/speak?tab=conversation')}
      onNavigateSpeak={() => router.push('/speak?tab=pronunciation')}
      onNavigateListen={() => router.push('/speak?tab=listening')}
      onNavigateGames={() => router.push('/games?tab=games')}
      onNavigateRewards={() => router.push('/games?tab=badges')}
      onNavigateNotes={() => router.push('/notes')}
    />
  );
}
