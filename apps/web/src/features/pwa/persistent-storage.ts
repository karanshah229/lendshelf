import { useEffect } from 'react';

const ASKED_KEY = 'lendshelf.storagePersistAsked';

/** The installed app gets its own ask: Chrome grants persistence to installed apps. */
function askedKey(): string {
  const installed =
    typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches;
  return installed ? `${ASKED_KEY}.app` : ASKED_KEY;
}

/**
 * Asks the browser, once in a tab and once more in the installed app, to keep this site's storage (the offline copy of the
 * user's books) instead of clearing it when space runs low; iPhone clears unused sites' data
 * after a few weeks otherwise. Chrome decides silently, Firefox may ask. The answer is ignored:
 * the data lives in Firestore anyway.
 */
export async function askPersistentStorage(storage: Storage = window.localStorage): Promise<void> {
  try {
    const key = askedKey();
    if (storage.getItem(key)) return;
    if (typeof navigator.storage?.persist !== 'function') return;
    storage.setItem(key, '1');
    await navigator.storage.persist();
  } catch {
    // Storage blocked, or the browser refused: nothing to do.
  }
}

/** Call in the signed-in app shell. */
export function usePersistentStorage(): void {
  useEffect(() => {
    void askPersistentStorage();
  }, []);
}
