import React from 'react';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { DinoStudentLearningScreen, StudentRouteGuard } from '@dinospeak/ui';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000/api/v1';

export default function MobileLearnPage() {
  const router = useRouter();

  return (
    <StudentRouteGuard onRedirectToLogin={() => router.replace('/')}>
      <DinoStudentLearningScreen
        apiUrl={API_URL}
        platformLabel={`Mobile (${Platform.OS.toUpperCase()})`}
        onNavigateHome={() => router.replace('/')}
        onNavigateRegister={() => router.push('/register')}
        onNavigateNotes={() => router.push('/notes')}
      />
    </StudentRouteGuard>
  );
}
