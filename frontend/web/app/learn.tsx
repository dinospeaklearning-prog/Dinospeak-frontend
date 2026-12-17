import React from 'react';
import { useRouter } from 'expo-router';
import { DinoStudentLearningScreen, StudentRouteGuard, useResponsive } from '@dinospeak/ui';
import { resolveWebApiUrl } from '../src/apiConfig';

export default function WebLearnPage() {
  const apiUrl = resolveWebApiUrl();
  const router = useRouter();
  const { isDesktop, isTablet } = useResponsive();
  const viewportLabel = isDesktop
    ? 'Desktop Browser'
    : isTablet
      ? 'Tablet Browser'
      : 'Mobile Browser';

  return (
    <StudentRouteGuard onRedirectToLogin={() => router.replace('/')}>
      <DinoStudentLearningScreen
        apiUrl={apiUrl}
        platformLabel={`Web (${viewportLabel})`}
        onNavigateHome={() => router.replace('/')}
        onNavigateRegister={() => router.push('/register')}
        onNavigateNotes={() => router.push('/notes')}
      />
    </StudentRouteGuard>
  );
}
