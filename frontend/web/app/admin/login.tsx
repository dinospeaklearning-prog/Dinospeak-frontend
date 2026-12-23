import React from 'react';
import { Href, useRouter } from 'expo-router';
import { DinoAdminLoginScreen } from '@dinospeak/ui';
import { resolveWebApiUrl } from '../../src/apiConfig';

export default function WebAdminLoginPage() {
  const router = useRouter();
  const apiUrl = resolveWebApiUrl();

  return (
    <DinoAdminLoginScreen
      apiUrl={apiUrl}
      onLoginSuccess={() => router.replace('/admin' as Href)}
    />
  );
}
