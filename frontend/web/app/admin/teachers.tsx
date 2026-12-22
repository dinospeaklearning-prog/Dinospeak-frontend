import React from 'react';
import { Href, useRouter } from 'expo-router';
import {
  DinoAdminDashboardScreen,
  DinoAdminLoginScreen,
  useAdminAuth,
  useResponsive,
} from '@dinospeak/ui';
import { resolveWebApiUrl } from '../../src/apiConfig';

export default function WebAdminTeachersPage() {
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
        onLoginSuccess={() => router.replace('/admin/teachers' as Href)}
      />
    );
  }

  return (
    <DinoAdminDashboardScreen
      apiUrl={apiUrl}
      initialSection="teachers"
      platformLabel={`Web (${viewportLabel})`}
      onRequireAdminLogin={() => router.replace('/admin/teachers' as Href)}
      onOpenTeacherPortal={() => router.push('/teacher/login' as Href)}
    />
  );
}
