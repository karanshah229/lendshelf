import { declineTermsAndSignOut } from '@lendshelf/core/features/terms/actions';

/**
 * "I don't agree". An installed app's own window may close; a browser tab can't be closed by
 * the page, so it signs out and the phone page says why. Nothing is deleted, and signing in
 * again shows the terms again.
 */
export function declineTerms(): void {
  window.close();
  if (window.closed) return;
  void declineTermsAndSignOut();
}
