import React from 'react';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { DinoAdminLoginScreen } from '@dinospeak/ui';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000/api/v1';

export default function MobileAdminLoginPage() {
  const router = useRouter();

  return (
    <DinoAdminLoginScreen
      apiUrl={API_URL}
      onLoginSuccess={() => router.replace('/admin')}
    />
  );
}
