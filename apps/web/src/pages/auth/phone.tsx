import { TERMS_DECLINED_MESSAGE } from '@lendshelf/core/features/terms/actions';
import { useTermsDeclinedNote } from '@lendshelf/core/features/terms/use-declined-note';
import { startPhoneSignIn } from '@lendshelf/core/firebase';
import { errorMessage } from '@lendshelf/core/lib/errors';
import { normalisePhone, type CountryCode } from '@lendshelf/core/lib/phone';
import { usePhoneAuthStore } from '@lendshelf/core/stores/phone-auth';
import { BookHeart } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { AuthShell } from '@/components/auth-shell';
import { OfflineHint, offlineDescription } from '@/components/offline';
import { PhoneInput } from '@/components/phone-input';
import { FieldError } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/misc';
import { useOnline } from '@/lib/use-online';

/** After this long without an answer, the button says what the wait is. */
const SLOW_AFTER_MS = 4000;

export default function PhonePage() {
  const navigate = useNavigate();
  const [country, setCountry] = useState<CountryCode>('IN');
  const [number, setNumber] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [slow, setSlow] = useState(false);
  const declined = useTermsDeclinedNote();
  const online = useOnline();

  useEffect(() => {
    if (!sending) return;
    const t = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(t);
  }, [sending]);

  const submit = async () => {
    if (sending || !online) return;
    const e164 = normalisePhone(number, country);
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
      void navigate('/code');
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
      onSubmit={submit}
      footer={
        <>
          <OfflineHint id="phone-offline">Sending a code needs a connection.</OfflineHint>
          <Button
            type="submit"
            size="lg"
            disabled={sending || !number.trim() || !online}
            aria-describedby={offlineDescription(online, 'phone-offline')}
          >
            {sending ? <Spinner /> : null}
            {sending ? (slow ? 'Checking this browser…' : 'Sending code…') : 'Send code'}
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            By continuing you agree to how LendShelf uses your data, set out in the{' '}
            <Link to="/privacy" className="underline underline-offset-2 hover:text-foreground">
              privacy policy
            </Link>
            .
          </p>
        </>
      }
    >
      {declined ? (
        <p role="status" className="rounded-lg border bg-muted px-4 py-3 text-sm leading-6">
          {TERMS_DECLINED_MESSAGE}
        </p>
      ) : null}
      <Label htmlFor="phone">Mobile number</Label>
      <PhoneInput
        id="phone"
        country={country}
        onCountryChange={(c) => {
          setCountry(c);
          setError(null);
        }}
        value={number}
        onChange={(e) => {
          setNumber(e.target.value);
          setError(null);
        }}
        autoFocus
        disabled={sending}
        invalid={!!error}
        errorId="phone-error"
      />
      <FieldError id="phone-error">{error}</FieldError>
    </AuthShell>
  );
}
