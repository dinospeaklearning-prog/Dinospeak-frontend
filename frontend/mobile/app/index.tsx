import React from 'react';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { DinoFoundationDashboard } from '@dinospeak/ui';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000/api/v1';

export default function MobileHomeScreen() {
  const router = useRouter();

  return (
    <DinoFoundationDashboard
      platformLabel={`Mobile (${Platform.OS.toUpperCase()})`}
      introHeading="Welcome to DinoSpeak"
      introDescription="Phase 1 foundation is active with Expo Router, TypeScript, and the shared DinoSpeak design system for Android and iOS."
      apiUrl={API_URL}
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
