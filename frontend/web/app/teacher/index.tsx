import React from 'react';
import { Href, useRouter } from 'expo-router';
import { DinoTeacherPortalScreen } from '@dinospeak/ui';
import { resolveWebApiUrl } from '../../src/apiConfig';

export default function WebTeacherPortalPage() {
  const router = useRouter();
  const apiUrl = resolveWebApiUrl();

  return (
    <DinoTeacherPortalScreen
      apiUrl={apiUrl}
      onRequireTeacherLogin={() => router.replace('/teacher/login' as Href)}
    />
  );
}
