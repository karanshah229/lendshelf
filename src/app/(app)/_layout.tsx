import { Stack } from 'expo-router';
import { Platform, View } from 'react-native';

import { usePushRegistration } from '@lendshelf/core/features/me/use-push-registration';
import { PushAskDialog } from '@/features/push-ask/push-ask-dialog';
import { SpotlightTour } from '@/features/tour/spotlight-tour';
import { useTourStore } from '@lendshelf/core/features/tour/tour';
import { useOpenPendingHref } from '@/hooks/use-pending-href';

export const unstable_settings = { anchor: '(tabs)' };

/** Signed-in app: tabs plus detail screens pushed on top. Screens render their own ScreenHeader. */
export default function AppLayout() {
  useOpenPendingHref();
  usePushRegistration();
  // While the tour runs, TalkBack reaches only its tip: Android ignores accessibilityViewIsModal.
  const touring = useTourStore((st) => st.step !== null);
  return (
    <>
      <View
        style={{ flex: 1 }}
        importantForAccessibility={
          touring && Platform.OS === 'android' ? 'no-hide-descendants' : 'auto'
        }
      >
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="add" options={{ presentation: 'modal' }} />
          <Stack.Screen name="pick-copy" options={{ presentation: 'modal' }} />
          <Stack.Screen name="lend/[itemId]" options={{ presentation: 'modal' }} />
          <Stack.Screen name="review/[workId]" options={{ presentation: 'modal' }} />
        </Stack>
      </View>
      {/* The in-context notification pre-prompt (C11). */}
      <PushAskDialog />
      {/* The feature tour (Me › Take the tour; once after onboarding). */}
      <SpotlightTour />
    </>
  );
}
