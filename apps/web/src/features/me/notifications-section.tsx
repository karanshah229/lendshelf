import { BellOff } from 'lucide-react';

import { Section } from '@/components/section';

import { SettingsCard, SettingsRow } from './settings-row';

/** "Notifications": push isn't on the web yet, so say where they come from. */
export function NotificationsSection() {
  return (
    <Section title="Notifications">
      <SettingsCard>
        <SettingsRow
          icon={BellOff}
          label="Push notifications"
          detail="Notifications come through the LendShelf phone app."
        />
      </SettingsCard>
    </Section>
  );
}
