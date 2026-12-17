import React from 'react';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { DinoAdminDashboardScreen } from '@dinospeak/ui';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000/api/v1';

export default function MobileAdminDashboardPage() {
  const router = useRouter();

  return (
    <DinoAdminDashboardScreen
      apiUrl={API_URL}
      platformLabel={`Mobile (${Platform.OS.toUpperCase()})`}
      onRequireAdminLogin={() => router.replace('/admin/login')}
    />
  );
}
