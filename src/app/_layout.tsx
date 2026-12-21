import {
  BarlowCondensed_600SemiBold,
  BarlowCondensed_700Bold,
  BarlowCondensed_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/barlow-condensed';
import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, Platform, useColorScheme } from 'react-native';

import { AuthGate } from '@/components/auth-gate';
import { Colors, DisplayFonts } from '@/constants/theme';
import { ReminderSync } from '@/features/reminders/reminder-sync';
import { AuthProvider } from '@/providers/auth-provider';

void SplashScreen.preventAutoHideAsync();

/** Navigation chrome (headers, backgrounds) in the Shelf Tag palette. */
function navigationTheme(scheme: 'light' | 'dark'): Theme {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const c = Colors[scheme];
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: c.tint,
      background: c.background,
      card: c.backgroundElement,
      text: c.text,
      border: c.line,
      notification: c.tagExpired,
    },
  };
}

export default function RootLayout() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const [fontsLoaded, fontError] = useFonts({
    BarlowCondensed_600SemiBold,
    BarlowCondensed_700Bold,
    BarlowCondensed_800ExtraBold,
  });
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, retry: 1 },
          mutations: { retry: 0 },
        },
      }),
  );

  // Coming back to the app refreshes what's on screen (another phone on the same account may have
  // changed it). React Query only notices this by itself in a browser.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const subscription = AppState.addEventListener('change', (state) =>
      focusManager.setFocused(state === 'active'),
    );
    return () => subscription.remove();
  }, []);

  // Keep the splash up until the label typeface is ready (or failed: the system font then stands in).
  const ready = fontsLoaded || !!fontError;
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);
  if (!ready) return null;

  const c = Colors[scheme];
  return (
    <ThemeProvider value={navigationTheme(scheme)}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <AuthGate>
            <ReminderSync />
            <Stack
              screenOptions={{
                headerTitleStyle: { fontFamily: DisplayFonts.bold, fontSize: 22, color: c.text },
                headerTintColor: c.tint,
                headerShadowVisible: false,
                headerStyle: { backgroundColor: c.backgroundElement },
                contentStyle: { backgroundColor: c.background },
              }}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen
                name="item/new"
                options={{ title: 'Add item', headerBackTitle: 'Fridge' }}
              />
              <Stack.Screen
                name="item/[id]"
                options={{ title: 'Edit item', headerBackTitle: 'Fridge' }}
              />
              <Stack.Screen
                name="scan/review"
                options={{ title: 'Review receipt', headerBackTitle: 'Scan' }}
              />
              <Stack.Screen name="product/scan" options={{ title: 'Scan barcode' }} />
              <Stack.Screen name="product/find" options={{ title: 'Find product' }} />
            </Stack>
          </AuthGate>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
