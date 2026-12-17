import React from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { DinoAdminDashboardScreen, useResponsive } from '@dinospeak/ui';
import { isLocalPrivateHost } from '../../src/apiConfig';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000/api/v1';

export default function WebAdminDashboardPage() {
  const router = useRouter();
  const { isDesktop, isTablet } = useResponsive();
  const viewportLabel = isDesktop
    ? 'Desktop Browser'
    : isTablet
      ? 'Tablet Browser'
      : 'Mobile Browser';

  if (!isLocalPrivateHost()) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#F8FAFC' }}>
        <Text style={{ fontSize: 18, fontWeight: '900', color: '#B91C1C', textAlign: 'center' }}>
          403 Forbidden — Admin Portal is private and restricted to localhost access only.
        </Text>
      </View>
    );
  }

  return (
    <DinoAdminDashboardScreen
      apiUrl={API_URL}
      platformLabel={`Web (${viewportLabel})`}
      onRequireAdminLogin={() => router.replace('/admin/login')}
    />
  );
}
