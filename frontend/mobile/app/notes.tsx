import React from 'react';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { DinoStudentNotesScreen, StudentRouteGuard } from '@dinospeak/ui';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000/api/v1';

export default function MobileNotesPage() {
  const router = useRouter();

  return (
    <StudentRouteGuard onRedirectToLogin={() => router.replace('/')}>
      <DinoStudentNotesScreen
        apiUrl={API_URL}
        platformLabel={`Mobile (${Platform.OS.toUpperCase()})`}
        onNavigateHome={() => router.replace('/')}
        onNavigateRegister={() => router.push('/register')}
      />
    </StudentRouteGuard>
  );
}
