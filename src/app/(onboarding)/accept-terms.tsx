import { router, type Href } from 'expo-router';
import { Check, ScrollText } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, BackHandler, Platform, Pressable, View } from 'react-native';

import { AuthShell } from '@/components/auth-shell';
import { FieldError } from '@/components/field-error';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { TermsSections, TermsSummary } from '@/features/terms/terms-text';
import { acceptCurrentTerms, declineTermsAndSignOut } from '@lendshelf/core/features/terms/actions';
import { TERMS_UPDATED } from '@lendshelf/core/features/terms/terms';
import { errorMessage } from '@lendshelf/core/lib/errors';

// Added by this change; typed routes regenerate when the dev server runs.
const PRIVACY_HREF = '/privacy' as Href;

const DECLINE_NOTE =
  Platform.OS === 'android'
    ? 'Choosing “I don’t agree” closes LendShelf.'
    : 'Choosing “I don’t agree” signs you out.';

/**
 * "I don't agree". Android closes the app and stays signed in, so opening it again shows the
 * terms again. iOS can't close an app, so it signs out. On the web, a window the app opened
 * itself (an installed app) may close; otherwise the tab signs out.
 */
function decline() {
  if (Platform.OS === 'android') {
    BackHandler.exitApp();
    return;
  }
  if (Platform.OS === 'web') {
    window.close();
    if (window.closed) return;
  }
  void declineTermsAndSignOut();
}

/** Sign-in step 3: accept the terms of use (every user, and again when they change). */
export default function AcceptTermsScreen() {
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [adult, setAdult] = useState(false);

  const accept = async () => {
    if (saving || !adult) return;
    setSaving(true);
    setError(null);
    try {
      await acceptCurrentTerms();
      // The session now counts the terms as accepted, so the gate moves on to the next step.
    } catch (e) {
      setError(errorMessage(e, 'Couldn’t save that. Check your connection and try again.'));
      setSaving(false);
    }
  };

  return (
    <AuthShell
      icon={ScrollText}
      title="Terms of use"
      description={`Last updated ${TERMS_UPDATED}`}
      step={{ current: 3, total: 5 }}
      back={false}
      focusableScroll
      footer={
        <>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: adult, disabled: saving }}
            onPress={() => setAdult((a) => !a)}
            disabled={saving}
            className="min-h-12 flex-row items-center gap-3 rounded-lg border border-border p-3"
          >
            <View
              className={
                adult
                  ? 'size-6 items-center justify-center rounded border border-primary bg-primary'
                  : 'size-6 items-center justify-center rounded border border-input'
              }
            >
              {adult ? <Icon as={Check} size={16} className="text-primary-foreground" /> : null}
            </View>
            <Text className="text-sm">I’m 18 or older</Text>
          </Pressable>
          <FieldError>{error}</FieldError>
          <Button size="lg" onPress={accept} disabled={saving || !adult}>
            {saving ? <ActivityIndicator size="small" /> : null}
            <Text>{saving ? 'Saving…' : 'I agree'}</Text>
          </Button>
          <Button variant="outline" size="lg" onPress={decline} disabled={saving}>
            <Text>I don’t agree</Text>
          </Button>
          <Text className="text-center text-xs text-muted-foreground">{DECLINE_NOTE}</Text>
        </>
      }
    >
      <TermsSummary />
      <TermsSections />
      <View className="gap-1">
        <Text className="text-sm leading-6 text-muted-foreground">
          How we handle your data is explained in the privacy policy.
        </Text>
        <Button
          variant="link"
          className="self-start px-0"
          onPress={() => router.push(PRIVACY_HREF)}
        >
          <Text>Read the privacy policy</Text>
        </Button>
      </View>
    </AuthShell>
  );
}
