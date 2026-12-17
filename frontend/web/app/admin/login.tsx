import React from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { DinoAdminLoginScreen } from '@dinospeak/ui';
import { isLocalPrivateHost } from '../../src/apiConfig';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000/api/v1';

export default function WebAdminLoginPage() {
  const router = useRouter();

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
    <DinoAdminLoginScreen
      apiUrl={API_URL}
      onLoginSuccess={() => router.replace('/admin')}
    />
  );
}
