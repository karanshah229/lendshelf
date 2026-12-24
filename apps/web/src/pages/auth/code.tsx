import { startPhoneSignIn } from '@lendshelf/core/firebase';
import { errorMessage } from '@lendshelf/core/lib/errors';
import { formatPhone } from '@lendshelf/core/lib/phone';
import { usePhoneAuthStore } from '@lendshelf/core/stores/phone-auth';
import { MessageSquareText } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { toast } from 'sonner';

import { AuthShell } from '@/components/auth-shell';
import { OfflineHint, offlineDescription } from '@/components/offline';
import { OtpInput } from '@/components/otp-input';
import { FieldError } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/misc';
import { useOnline } from '@/lib/use-online';

const CODE_LENGTH = 6;
const RESEND_AFTER_S = 30;

export default function CodePage() {
  const navigate = useNavigate();
  const phone = usePhoneAuthStore((s) => s.phone);
  const pending = usePhoneAuthStore((s) => s.pending);
  const sentAt = usePhoneAuthStore((s) => s.sentAt);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const online = useOnline();

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const verify = useCallback(
    async (value: string) => {
      if (!pending || verifying || !online) return;
      setVerifying(true);
      setError(null);
      try {
        await pending.confirm(value);
        usePhoneAuthStore.getState().clear();
        // The gate moves on to the name step (or the app) once the session updates.
      } catch (e) {
        setError(errorMessage(e, 'That code didn’t work. Please try again.'));
        setCode('');
      } finally {
        setVerifying(false);
      }
    },
    [pending, verifying, online]
  );

  if (!phone || !pending) return <Navigate to="/phone" replace />;

  const secondsLeft = Math.max(0, RESEND_AFTER_S - Math.floor((now - (sentAt ?? 0)) / 1000));

  const resend = async () => {
    setResending(true);
    setError(null);
    try {
      const next = await startPhoneSignIn(phone);
      usePhoneAuthStore.getState().setPending(phone, next);
      setCode('');
      toast.success('New code sent');
    } catch (e) {
      setError(errorMessage(e, 'Couldn’t resend the code.'));
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthShell
      icon={MessageSquareText}
      title="Enter the code"
      description={
        <>
          We sent a 6-digit code to{' '}
          <span className="font-medium text-foreground">{formatPhone(phone)}</span>.
        </>
      }
      step={{ current: 2, total: 5 }}
      onBack={() => {
        usePhoneAuthStore.getState().clear();
        void navigate('/phone', { replace: true });
      }}
      onSubmit={() => void verify(code)}
      footer={
        <>
          <OfflineHint id="code-offline">Checking the code needs a connection.</OfflineHint>
          <Button
            type="submit"
            size="lg"
            disabled={verifying || code.length < CODE_LENGTH || !online}
            aria-describedby={offlineDescription(online, 'code-offline')}
          >
            {verifying ? <Spinner /> : null}
            {verifying ? 'Verifying…' : 'Verify'}
          </Button>
          {secondsLeft > 0 ? (
            <p className="flex h-10 items-center justify-center text-sm text-muted-foreground">
              Resend code in {secondsLeft}s
            </p>
          ) : (
            <Button
              variant="ghost"
              onClick={resend}
              disabled={resending || !online}
              aria-describedby={offlineDescription(online, 'code-offline')}
            >
              {resending ? 'Sending…' : 'Resend code'}
            </Button>
          )}
        </>
      }
    >
      <OtpInput
        value={code}
        onChange={(v) => {
          setCode(v);
          setError(null);
        }}
        onComplete={(v) => void verify(v)}
        length={CODE_LENGTH}
        autoFocus
        disabled={verifying}
        invalid={!!error}
        errorId="code-error"
      />
      <FieldError id="code-error">{error}</FieldError>
    </AuthShell>
  );
}
