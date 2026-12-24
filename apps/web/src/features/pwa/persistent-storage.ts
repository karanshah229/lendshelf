import { useEffect } from 'react';

const ASKED_KEY = 'lendshelf.storagePersistAsked';

/**
 * Asks the browser, once per browser, to keep this site's storage (the offline copy of the
 * user's books) instead of clearing it when space runs low; iPhone clears unused sites' data
 * after a few weeks otherwise. Chrome decides silently, Firefox may ask. The answer is ignored:
 * the data lives in Firestore anyway.
 */
export async function askPersistentStorage(storage: Storage = window.localStorage): Promise<void> {
  try {
    if (storage.getItem(ASKED_KEY)) return;
    if (typeof navigator.storage?.persist !== 'function') return;
    storage.setItem(ASKED_KEY, '1');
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
