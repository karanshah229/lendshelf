import { Smartphone } from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SettingsCard, SettingsRow } from '@/features/me/settings-row';
import { Section } from '@/components/section';

import { InstallDialog } from './install-dialog';
import { useInstall, type Install } from './use-install';

/** Opens the browser's install prompt, or the steps for this browser when there is none. */
function useInstallAction(install: Install) {
  const [showSteps, setShowSteps] = useState(false);
  const start = () => {
    if (install.canPrompt) void install.prompt();
    else setShowSteps(true);
  };
  const dialog = (
    <InstallDialog open={showSteps} onOpenChange={setShowSteps} platform={install.platform} />
  );
  return { start, dialog };
}

/** Phones always (they can at least follow the steps); computers only with Chrome's prompt. */
export function canOfferInstall(install: Install): boolean {
  if (install.installed) return false;
  return install.isPhone || install.canPrompt;
}

function rowDetail(install: Install): string {
  if (install.platform === 'ios-safari' || install.platform === 'ios-other')
    return 'Add LendShelf to your Home Screen';
  if (install.isPhone) return 'Add LendShelf to your home screen, with your other apps';
  return 'Open LendShelf in its own window';
}

/** Me › App › Install app. Hidden once installed. */
export function InstallSection() {
  const install = useInstall();
  const { start, dialog } = useInstallAction(install);
  if (!canOfferInstall(install)) return null;
  return (
    <Section title="App">
      <SettingsCard>
        <SettingsRow
          icon={Smartphone}
          label="Install app"
          detail={rowDetail(install)}
          onClick={start}
        />
      </SettingsCard>
      {dialog}
    </Section>
  );
}

const DISMISSED_KEY = 'lendshelf.installBannerDismissedAt';
const HIDE_FOR_MS = 30 * 24 * 60 * 60 * 1000;

const dismissListeners = new Set<() => void>();

function readDismissedAt(): number {
  try {
    return Number(window.localStorage.getItem(DISMISSED_KEY)) || 0;
  } catch {
    return 0;
  }
}

/** Whether the Home banner was closed in the last 30 days. */
export function bannerDismissed(now = Date.now()): boolean {
  return now - readDismissedAt() < HIDE_FOR_MS;
}

function dismissBanner(): void {
  try {
    window.localStorage.setItem(DISMISSED_KEY, String(Date.now()));
  } catch {
    // Storage blocked: the banner just comes back next time.
  }
  dismissListeners.forEach((l) => l());
}

function useBannerDismissed(): boolean {
  return useSyncExternalStore(
    (cb) => {
      dismissListeners.add(cb);
      return () => dismissListeners.delete(cb);
    },
    () => bannerDismissed(),
    () => true
  );
}

/** Home: "Install LendShelf", until it's installed or closed (for 30 days). */
export function InstallBanner() {
  const install = useInstall();
  const dismissed = useBannerDismissed();
  const { start, dialog } = useInstallAction(install);
  // Steps that only say "use another browser" aren't worth a banner.
  const show =
    canOfferInstall(install) &&
    !dismissed &&
    (install.canPrompt || install.platform !== 'unsupported');
  if (!show) return null;
  return (
    <section aria-labelledby="install-banner-title">
      <Card className="flex-row items-center gap-4 p-4">
        <span className="flex size-11 shrink-0 items-center justify-center self-start rounded-xl bg-primary text-primary-foreground">
          <Smartphone className="size-5" aria-hidden />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 id="install-banner-title" className="font-semibold">
            Install LendShelf
          </h2>
          <p className="text-sm text-muted-foreground">
            Open it from your home screen like any app, even with no connection.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button className="min-h-12" onClick={start}>
              Install
            </Button>
            <Button variant="ghost" className="min-h-12" onClick={dismissBanner}>
              Not now
            </Button>
          </div>
        </div>
      </Card>
      {dialog}
    </section>
  );
}
