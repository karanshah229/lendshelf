import '../../global.css';

import { PortalHost } from '@rn-primitives/portal';
import { SplashScreen, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { FadeIn, FadeOut } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Toaster } from 'sonner-native';

import { SessionBootstrap } from '@/components/session-bootstrap';
import { useApplyTheme, useColorScheme } from '@/hooks/use-color-scheme';
import { useNotificationRouting } from '@/hooks/use-notification-routing';
import { useKeepPendingLink } from '@/hooks/use-pending-href';
import { NAV_THEME } from '@/lib/theme';
import {
  isOnboarded,
  useContactsHydrated,
  useContactsStore,
} from '@lendshelf/core/stores/contacts';
import { useModalLayerStore } from '@lendshelf/core/stores/modal-layer';
import { appGuardRedirect, selectStatus, useSessionStore } from '@lendshelf/core/stores/session';

const WEB_TOAST_ANIMATION =
  Platform.OS === 'web' ? { enter: FadeIn.duration(200), exit: FadeOut.duration(150) } : undefined;

export { ErrorBoundary } from 'expo-router';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  useApplyTheme();
  const { colorScheme, isDark } = useColorScheme();
  const modalOpen = useModalLayerStore((s) => s.open > 0);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider value={NAV_THEME[colorScheme]}>
          <StatusBar style={isDark ? 'light' : 'dark'} />
          <SessionBootstrap />
          {/* While a dialog is open, TalkBack stays inside it (see stores/modal-layer.ts). */}
          <View
            style={{ flex: 1 }}
            importantForAccessibility={modalOpen ? 'no-hide-descendants' : 'auto'}
          >
            <RootNavigator />
          </View>
          <Toaster
            position="top-center"
            // Below the screen header, so a toast never covers Back (QA B24).
            offset={56}
            // Reanimated on web only runs predefined layout animations; sonner's custom worklets
            // log "Couldn't load entering/exiting animation" for every toast (QA B23).
            animation={WEB_TOAST_ANIMATION}
            // No richColors: its tinted titles are 3.1 to 4.4:1 in the light theme; the icon keeps
            // the colour cue. Action buttons reach 48 dp; every toast gets a named close button
            // from lib/toast.ts (WCAG).
            toastOptions={{ actionButtonStyle: { minHeight: 48, justifyContent: 'center' } }}
            theme={isDark ? 'dark' : 'light'}
            duration={3500}
          />
          <PortalHost />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Auth gate (Expo Router protected routes):
 *   signed out            → (auth)/phone → (auth)/code
 *   current terms of use not accepted → (onboarding)/accept-terms
 *   signed in, no profile → (onboarding)/name
 *   profile, contacts step not done on this device → contacts
 *   otherwise             → (app): tabs and detail screens
 * The privacy policy opens at every step (the terms step links to it).
 */
function RootNavigator() {
  const status = useSessionStore(selectStatus);
  const uid = useSessionStore((s) => s.user?.uid);
  const hydrated = useContactsHydrated();
  const onboarded = useContactsStore((s) => isOnboarded(s.onboarded, uid));

  const loading = status === 'loading' || !hydrated;
  const ready = status === 'ready';
  const needsContacts = ready && !onboarded;
  // Without a target, a screen whose guard fails falls back to the first allowed route in
  // sorted order, which is (auth)/code: signing out flashed the Code screen before /phone.
  const signedOutTo = status === 'signedOut' ? '/phone' : undefined;
  // A plain target, so no stray `?loanId=` from the blocked route (see appGuardRedirect).
  const appRedirect = appGuardRedirect(status, needsContacts);

  // Push taps and links that arrive before the app is usable are kept and opened afterwards.
  useNotificationRouting();
  const onboarding =
    status === 'signedOut' || status === 'needsTerms' || status === 'needsProfile' || needsContacts;
  useKeepPendingLink(loading ? true : !onboarding);

  useEffect(() => {
    if (!loading) void SplashScreen.hideAsync();
  }, [loading]);

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator accessibilityLabel="Loading" />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={status === 'signedOut'}>
        <Stack.Screen name="(auth)/phone" />
        <Stack.Screen name="(auth)/code" />
      </Stack.Protected>
      <Stack.Protected guard={status === 'needsTerms'} redirectTo={signedOutTo}>
        <Stack.Screen name="(onboarding)/accept-terms" />
      </Stack.Protected>
      <Stack.Protected guard={status === 'needsProfile'} redirectTo={signedOutTo}>
        <Stack.Screen name="(onboarding)/name" />
      </Stack.Protected>
      <Stack.Protected guard={ready && !needsContacts} redirectTo={appRedirect}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={ready} redirectTo={signedOutTo}>
        <Stack.Screen name="contacts" />
      </Stack.Protected>
      <Stack.Screen name="privacy" />
    </Stack>
  );
}
