import React from 'react';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  AdminAuthProvider,
  colors,
  LanguageProvider,
  StudentAuthProvider,
} from '@dinospeak/ui';
import { resolveWebApiUrl } from '../src/apiConfig';

export default function WebRootLayout() {
  const apiUrl = resolveWebApiUrl();
  return (
    <SafeAreaProvider>
      <LanguageProvider>
        <AdminAuthProvider apiUrl={apiUrl}>
          <StudentAuthProvider apiUrl={apiUrl}>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.background },
              }}
            />
          </StudentAuthProvider>
        </AdminAuthProvider>
      </LanguageProvider>
    </SafeAreaProvider>
  );
}
