import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  AdminAuthProvider,
  colors,
  DinoAchievementProvider,
  DinoAdvertisementProvider,
  LanguageProvider,
  NavigationHistoryProvider,
  StudentAuthProvider,
  TeacherAuthProvider,
} from '@dinospeak/ui';
import { resolveWebApiUrl } from '../src/apiConfig';

function ensureMobileViewportStyles() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const meta = document.querySelector('meta[name="viewport"]');
  if (meta) {
    meta.setAttribute(
      'content',
      'width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content, shrink-to-fit=no'
    );
  }
  if (!document.getElementById('dinospeak-mobile-viewport')) {
    const style = document.createElement('style');
    style.id = 'dinospeak-mobile-viewport';
    style.textContent = `
      html, body {
        height: 100% !important;
        height: 100dvh !important;
        max-height: 100dvh !important;
        min-height: 0 !important;
        width: 100% !important;
        overflow: hidden !important;
        overscroll-behavior-y: contain;
      }
      #root {
        display: flex !important;
        flex: 1 1 0% !important;
        height: 100% !important;
        height: 100dvh !important;
        max-height: 100dvh !important;
        min-height: 0 !important;
        width: 100% !important;
        overflow: hidden !important;
      }
      div[style*="overflow-y: auto"], div[style*="overflow: auto"] {
        -webkit-overflow-scrolling: touch;
      }
    `;
    document.head.appendChild(style);
  }
}

if (Platform.OS === 'web') {
  ensureMobileViewportStyles();
}

export default function WebRootLayout() {
  const apiUrl = resolveWebApiUrl();
  const router = useRouter();
  useEffect(() => {
    ensureMobileViewportStyles();
  }, []);

  return (
    <SafeAreaProvider>
      <LanguageProvider>
        <NavigationHistoryProvider>
          <AdminAuthProvider apiUrl={apiUrl}>
            <TeacherAuthProvider apiUrl={apiUrl}>
              <StudentAuthProvider apiUrl={apiUrl}>
                <DinoAdvertisementProvider
                  apiUrl={apiUrl}
                  onNavigateInternal={(routePath) => router.push(routePath as never)}
                >
                  <DinoAchievementProvider apiUrl={apiUrl}>
                    <Stack
                      screenOptions={{
                        headerShown: false,
                        contentStyle: { backgroundColor: colors.background },
                      }}
                    />
                  </DinoAchievementProvider>
                </DinoAdvertisementProvider>
              </StudentAuthProvider>
            </TeacherAuthProvider>
          </AdminAuthProvider>
        </NavigationHistoryProvider>
      </LanguageProvider>
    </SafeAreaProvider>
  );
}
