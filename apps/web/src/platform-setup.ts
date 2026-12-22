/**
 * Hands the shared core what it needs from the browser. `main.tsx` imports this first, so the
 * stores and the Firebase client find it in place when they load.
 *
 * Only side-effect-free modules are imported here: anything that imports a persisted store is
 * loaded on first use, because a store reads its storage the moment it is created.
 */
import { setAppEnv } from '@lendshelf/core/firebase/config';
import { DEFAULT_REGION } from '@lendshelf/core/lib/phone';
import { setPlatform } from '@lendshelf/core/platform';
import { toast } from 'sonner';

import { navigateTo } from '@/lib/navigation';

setAppEnv(__APP_ENV__);

/**
 * India, like the sign-in page. Browsers in India usually say "en-US", which would turn typed
 * 10-digit numbers into US ones; people elsewhere pick their country in the number field.
 */
function browserRegion() {
  return DEFAULT_REGION;
}

async function openUrl(url: string): Promise<void> {
  const opened = window.open(url, '_blank', 'noopener,noreferrer');
  // With noopener, window.open returns null even when the tab opened; only a thrown error
  // (an invalid URL) or a blocked popup we can detect is reported as a failure.
  if (opened === undefined) throw new Error('Could not open the link');
}

async function shareText(text: string): Promise<boolean> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ text });
      return true;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return false;
    }
  }
  await openUrl(`https://wa.me/?text=${encodeURIComponent(text)}`);
  return true;
}

setPlatform({
  os: 'web',
  osVersion: 0,
  storage: window.localStorage,
  openUrl,
  navigate: (path, how) => navigateTo(path, how),
  toast: {
    error: (message) => void toast.error(message),
    success: (message) => void toast.success(message),
  },
  shareText,
  push: {
    supported: false,
    getPermissionState: async () => ({ permission: 'unsupported', canAskAgain: false }),
    register: async () => 'unsupported',
    unregister: async () => {},
    forget: () => {},
  },
  contacts: {
    hasAddressBook: false,
    deviceRegion: browserRegion,
    getPermission: async () => 'granted',
    requestPermission: async () => 'granted',
    read: async () => (await import('@lendshelf/core/platform/web-contacts')).webContacts.read(),
  },
});
