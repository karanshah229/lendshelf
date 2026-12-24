import { useSessionStore } from '@lendshelf/core/stores/session';
import { Bell, BellOff } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { Section } from '@/components/section';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/misc';
import { registerWebPush } from '@/features/push/adapter';
import { useWebPushState, type WebPushState } from '@/features/push/use-web-push';

import { SettingsCard, SettingsRow } from './settings-row';

const DETAIL: Record<WebPushState, string> = {
  'install-first':
    'Install LendShelf to your home screen to get notifications on iPhone. New requests also show on Loans.',
  unsupported:
    'This browser can’t show notifications. New requests show on Loans and as a count on its tab.',
  denied:
    'Notifications are blocked for LendShelf in this browser. To allow them, open the site settings (the icon left of the address, or the app’s info in Android settings), set Notifications to Allow, then come back.',
  off: 'Get told about borrow requests, answers and due dates, even when LendShelf is closed.',
  on: 'You’ll get borrow requests, answers and due-date reminders here.',
};

/** "Notifications on this device": turn web push on or off for this browser. */
export function NotificationsSection() {
  const uid = useSessionStore((s) => s.user?.uid ?? null);
  const state = useWebPushState(uid);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState('');

  const turnOn = async () => {
    if (!uid) return;
    setBusy(true);
    setResult('');
    try {
      const permission = await registerWebPush(uid, { prompt: true });
      setResult(permission === 'granted' ? 'Notifications are on.' : 'Notifications stay off.');
    } catch {
      setResult('Couldn’t turn on notifications. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const turnOff = async () => {
    if (!uid) return;
    setBusy(true);
    setResult('');
    try {
      const { removeWebPushToken } = await import('@/features/push/web-push');
      await removeWebPushToken(uid, { off: true });
      setResult('Notifications are off on this device.');
    } catch {
      setResult('Couldn’t turn off notifications. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const on = state === 'on';
  const label = on ? 'Turn off' : 'Turn on';
  const busyLabel = on ? 'Turning off' : 'Turning on';
  let action: ReactNode = null;
  if (state === 'off' || on) {
    action = (
      <Button
        variant={on ? 'outline' : 'default'}
        className="min-h-12 min-w-24"
        disabled={busy || !uid}
        aria-pressed={on}
        onClick={on ? () => void turnOff() : () => void turnOn()}
      >
        {busy ? <Spinner label={busyLabel} /> : null}
        {label}
      </Button>
    );
  }

  return (
    <Section title="Notifications">
      <SettingsCard>
        <SettingsRow
          icon={on ? Bell : BellOff}
          label="Notifications on this device"
          detail={DETAIL[state]}
          right={action}
        />
      </SettingsCard>
      <p role="status" className="px-1 pt-2 text-sm text-muted-foreground empty:hidden">
        {result}
      </p>
    </Section>
  );
}
