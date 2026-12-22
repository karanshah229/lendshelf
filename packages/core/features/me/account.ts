/** Sign-out and account deletion with the client-side cleanup they need. */
import { api } from '../../lib/api';
import { signOut } from '../../firebase';
import { useSessionStore } from '../../stores/session';
import { platform } from '../../platform';

const withTimeout = <T>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<void>((resolve) => setTimeout(resolve, ms))]);

/**
 * Removes this device's push token with `unregisterPushToken` (best effort, while still signed
 * in, at most 4 s so a slow network can't block sign-out), then signs out.
 * Firestore's offline cache is not cleared here: see DECISIONS #29.
 */
export async function signOutAndCleanUp(): Promise<void> {
  const uid = useSessionStore.getState().user?.uid;
  if (uid) await withTimeout(platform().push.unregister(uid), 4000);
  await signOut();
}

/**
 * Deletes the account on the server (all data, then the Auth user) and signs out locally.
 * The users doc (and its push tokens) is gone with the account.
 */
export async function deleteAccountAndSignOut(): Promise<void> {
  const session = useSessionStore.getState();
  session.setDeletingAccount(true);
  try {
    await api.deleteAccount({});
  } catch (e) {
    session.setDeletingAccount(false);
    throw e;
  }
  platform().push.forget();
  try {
    await signOut();
  } catch {
    // The Auth user no longer exists; the local session is cleared either way.
  }
}
