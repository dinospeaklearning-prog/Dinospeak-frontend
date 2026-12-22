import React from 'react';
import { Href, useRouter } from 'expo-router';
import {
  DinoAdminDashboardScreen,
  DinoAdminLoginScreen,
  useAdminAuth,
  useResponsive,
} from '@dinospeak/ui';
import { resolveWebApiUrl } from '../../../src/apiConfig';

export default function WebAdminAcademySchedulingPage() {
  const router = useRouter();
  const apiUrl = resolveWebApiUrl();
  const { adminToken, hydrated } = useAdminAuth();
  const { isDesktop, isTablet } = useResponsive();
  const viewportLabel = isDesktop
    ? 'Desktop Browser'
    : isTablet
      ? 'Tablet Browser'
      : 'Mobile Browser';

  if (hydrated && !adminToken) {
    return (
      <DinoAdminLoginScreen
        apiUrl={apiUrl}
        onLoginSuccess={() => router.replace('/admin/academy/scheduling' as Href)}
      />
    );
  }

  return (
    <DinoAdminDashboardScreen
      apiUrl={apiUrl}
      initialSection="academy"
      initialAcademySubTab="scheduling"
      platformLabel={`Web (${viewportLabel})`}
      onRequireAdminLogin={() => router.replace('/admin/academy/scheduling' as Href)}
      onOpenTeacherPortal={() => router.push('/teacher/login' as Href)}
    />
  );
}
