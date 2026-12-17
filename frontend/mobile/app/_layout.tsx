import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  AdminAuthProvider,
  colors,
  LanguageProvider,
  StudentAuthProvider,
} from '@dinospeak/ui';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000/api/v1';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <LanguageProvider>
        <AdminAuthProvider apiUrl={API_URL}>
          <StudentAuthProvider apiUrl={API_URL}>
            <StatusBar style="dark" />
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
