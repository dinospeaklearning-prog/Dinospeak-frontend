import React from 'react';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { DinoRegistrationScreen } from '@dinospeak/ui';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000/api/v1';

export default function MobileRegisterPage() {
  const router = useRouter();

  return (
    <DinoRegistrationScreen
      apiUrl={API_URL}
      platformLabel={`Mobile (${Platform.OS.toUpperCase()})`}
      onNavigateHome={() => router.replace('/')}
    />
  );
}
