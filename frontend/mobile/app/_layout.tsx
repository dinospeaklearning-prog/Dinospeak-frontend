import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  AdminAuthProvider,
  colors,
  DinoAdvertisementProvider,
  LanguageProvider,
  StudentAuthProvider,
} from '@dinospeak/ui';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000/api/v1';

export default function RootLayout() {
  const router = useRouter();
  return (
    <SafeAreaProvider>
      <LanguageProvider>
        <AdminAuthProvider apiUrl={API_URL}>
          <StudentAuthProvider apiUrl={API_URL}>
            <DinoAdvertisementProvider
              apiUrl={API_URL}
              onNavigateInternal={(routePath) => router.push(routePath as never)}
            >
              <StatusBar style="dark" />
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: colors.background },
                }}
              />
            </DinoAdvertisementProvider>
          </StudentAuthProvider>
        </AdminAuthProvider>
      </LanguageProvider>
    </SafeAreaProvider>
  );
}
