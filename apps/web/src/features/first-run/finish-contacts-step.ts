import { useContactsStore } from '@lendshelf/core/stores/contacts';

/**
 * Ends Find your people (finished or skipped): marks the step done for this user on this device,
 * which lets the gate into the app, then opens Home. A page the user was sent to before sign-in
 * (the session's pending page) still wins: the gate opens it once the app is usable.
 * The feature tour the phone app starts here isn't on the web.
 */
export function finishContactsStep(
  uid: string,
  navigate: (to: string, opts: { replace: boolean }) => unknown
): void {
  if (!uid) return;
  useContactsStore.getState().markOnboarded(uid);
  void navigate('/', { replace: true });
}
