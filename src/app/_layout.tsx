import '../global.css';

import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { NavigationBar } from 'expo-navigation-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAppStore, useThemeName } from '@/store/useAppStore';
import { COLORS } from '@/constants/colors';
import { useRealtimeSync } from '@/hooks/useRealtimeSync';

function RootLayout() {
  const hydrate = useAppStore((s) => s.hydrate);
  const hydrated = useAppStore((s) => s.hydrated);
  const userId = useAppStore((s) => s.user?.id ?? null);
  const onboarded = useAppStore((s) => s.onboarded);
  const theme = useThemeName(); // re-render chrome (status bar / background) on theme change
  useRealtimeSync();

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: COLORS.navBg }}>
      <SafeAreaProvider>
        <StatusBar style={COLORS.statusBar} />
        <NavigationBar style={theme === 'light' ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: COLORS.navBg },
            animation: 'fade',
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="verify-otp" />
          <Stack.Screen name="reset-password" />
          {/* The splash route decides where to go while data loads. */}
          <Stack.Protected guard={hydrated && !userId} redirectTo={hydrated ? '(tabs)' : 'index'}>
            <Stack.Screen name="auth" />
          </Stack.Protected>
          <Stack.Protected guard={hydrated && !!userId} redirectTo={hydrated && onboarded ? 'auth' : 'index'}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="rules" options={{ presentation: 'card', animation: 'slide_from_right' }} />
            <Stack.Screen name="memberships" options={{ presentation: 'card', animation: 'slide_from_right' }} />
            <Stack.Screen name="loyalty" options={{ presentation: 'card', animation: 'slide_from_right' }} />
            <Stack.Screen name="notifications" options={{ presentation: 'card', animation: 'slide_from_right' }} />
            <Stack.Screen name="booking-detail" options={{ presentation: 'card', animation: 'slide_from_right' }} />
            <Stack.Screen name="availability" options={{ presentation: 'card', animation: 'slide_from_right' }} />
            <Stack.Screen name="admin" options={{ presentation: 'card', animation: 'slide_from_right' }} />
            <Stack.Screen name="admin-mfa" options={{ presentation: 'card', animation: 'slide_from_right' }} />
            <Stack.Screen name="admin-users" options={{ presentation: 'card', animation: 'slide_from_right' }} />
            <Stack.Screen name="admin-user" options={{ presentation: 'card', animation: 'slide_from_right' }} />
            <Stack.Screen name="admin-booking" options={{ presentation: 'card', animation: 'slide_from_right' }} />
          </Stack.Protected>
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export default RootLayout;
