import React from 'react';
import { Href, useRouter } from 'expo-router';
import { DinoTeacherLoginScreen } from '@dinospeak/ui';
import { resolveWebApiUrl } from '../../src/apiConfig';

export default function WebTeacherLoginPage() {
  const router = useRouter();
  const apiUrl = resolveWebApiUrl();

  return (
    <DinoTeacherLoginScreen
      apiUrl={apiUrl}
      onLoginSuccess={() => router.replace('/teacher' as Href)}
    />
  );
}
