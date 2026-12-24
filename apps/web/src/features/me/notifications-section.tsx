import { BellOff } from 'lucide-react';

import { Section } from '@/components/section';

import { SettingsCard, SettingsRow } from './settings-row';

/**
 * "Notifications": push isn't in the web app yet (PWA plan, phase 4). Until then, say where
 * new requests show up, which is true on iPhone, Android and computers alike.
 */
export function NotificationsSection() {
  return (
    <Section title="Notifications">
      <SettingsCard>
        <SettingsRow
          icon={BellOff}
          label="Push notifications"
          detail="Not in the web app yet. New requests show on Loans and as a count on its tab."
        />
      </SettingsCard>
    </Section>
  );
}
