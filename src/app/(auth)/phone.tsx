import { router } from 'expo-router';
import { BookHeart } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { FieldError } from '@/components/field-error';
import { AuthShell } from '@/components/auth-shell';
import { PhoneInput } from '@/components/phone-input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { TERMS_DECLINED_MESSAGE } from '@lendshelf/core/features/terms/actions';
import { useTermsDeclinedNote } from '@lendshelf/core/features/terms/use-declined-note';
import { errorMessage } from '@lendshelf/core/lib/errors';
import { startPhoneSignIn } from '@lendshelf/core/firebase';
import { normalisePhone, type CountryCode } from '@lendshelf/core/lib/phone';
import { usePhoneAuthStore } from '@lendshelf/core/stores/phone-auth';

/** After this long without an answer, the button says what the wait is. */
const SLOW_AFTER_MS = 4000;

export default function PhoneScreen() {
  const [country, setCountry] = useState<CountryCode>('IN');
  const [number, setNumber] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  // Before the SMS goes out, Firebase checks the app (Play Integrity, or reCAPTCHA).
  // That usually takes 2-3 s in total, but much longer on a slow network.
  const [slow, setSlow] = useState(false);
  const declined = useTermsDeclinedNote();

  useEffect(() => {
    if (!sending) return;
    const t = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(t);
  }, [sending]);

  const e164 = normalisePhone(number, country);

  const submit = async () => {
    if (sending) return;
    if (!e164) {
      setError('Enter a valid mobile number.');
      return;
    }
    setError(null);
    setSlow(false);
    setSending(true);
    try {
      const pending = await startPhoneSignIn(e164);
      usePhoneAuthStore.getState().setPending(e164, pending);
      router.push('/code');
    } catch (e) {
      setError(errorMessage(e, 'Couldn’t send the code. Please try again.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <AuthShell
      icon={BookHeart}
      title="Welcome to LendShelf"
      description="Share books with friends and family. Sign in with your phone number. We’ll text you a 6-digit code."
      step={{ current: 1, total: 5 }}
      back={false}
      footer={
        <Button size="lg" onPress={submit} disabled={sending || !number.trim()}>
          {sending ? <ActivityIndicator size="small" /> : null}
          <Text>{sending ? (slow ? 'Checking this phone…' : 'Sending code…') : 'Send code'}</Text>
        </Button>
      }
    >
      {declined ? (
        <View
          className="rounded-lg border border-border bg-muted px-4 py-3"
          accessibilityLiveRegion="polite"
          role="status"
        >
          <Text className="text-sm leading-6">{TERMS_DECLINED_MESSAGE}</Text>
        </View>
      ) : null}
      <View className="gap-2">
        <Label nativeID="phone-label">Mobile number</Label>
        <PhoneInput
          country={country}
          onCountryChange={(c) => {
            setCountry(c);
            setError(null);
          }}
          value={number}
          onChangeText={(t) => {
            setNumber(t);
            setError(null);
          }}
          onSubmitEditing={submit}
          autoFocus
          editable={!sending}
          invalid={!!error}
          errorText={error}
        />
        <FieldError>{error}</FieldError>
      </View>
    </AuthShell>
  );
}
