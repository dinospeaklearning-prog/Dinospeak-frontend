import React, { useEffect } from 'react';
import { Href, useRouter } from 'expo-router';
import { DinoAdminDashboardScreen, useAdminAuth, useResponsive } from '@dinospeak/ui';
import { resolveWebApiUrl } from '../../src/apiConfig';

export default function WebAdminDashboardPage() {
  const router = useRouter();
  const apiUrl = resolveWebApiUrl();
  const { adminToken, hydrated } = useAdminAuth();
  const { isDesktop, isTablet } = useResponsive();
  const viewportLabel = isDesktop
    ? 'Desktop Browser'
    : isTablet
      ? 'Tablet Browser'
      : 'Mobile Browser';

  useEffect(() => {
    if (hydrated && !adminToken) {
      router.replace('/admin/login' as Href);
    }
  }, [hydrated, adminToken, router]);

  if (!hydrated || !adminToken) {
    return null;
  }

  return (
    <DinoAdminDashboardScreen
      apiUrl={apiUrl}
      platformLabel={`Web (${viewportLabel})`}
      onRequireAdminLogin={() => router.replace('/admin/login' as Href)}
      onOpenTeacherPortal={() => router.push('/teacher/login' as Href)}
    />
  );
}
