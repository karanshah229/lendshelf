import { signOut } from '../../firebase';
import { api } from '../../lib/api';
import { useSessionStore } from '../../stores/session';

import { TERMS_VERSION } from './terms';

/**
 * "I agree": records the current terms version on the server (`acceptTerms`), then marks it
 * accepted in the session so the sign-in gate moves on without waiting for the snapshot.
 * Throws when the call fails; the caller shows the error.
 */
export async function acceptCurrentTerms(): Promise<void> {
  await api.acceptTerms({ version: TERMS_VERSION, adult: true });
  useSessionStore.getState().markTermsAccepted(TERMS_VERSION);
}

/** Shown on the phone step after someone who declined the terms is signed out. */
export const TERMS_DECLINED_MESSAGE =
  'LendShelf can’t be used without accepting the terms of use, so you’ve been signed out.';

/**
 * "I don't agree" where the app can't close itself (iOS, a browser tab): signs out and leaves
 * a note for the phone step. Nothing is deleted; signing in again shows the terms again.
 */
export async function declineTermsAndSignOut(): Promise<void> {
  useSessionStore.getState().setTermsDeclined(true);
  await signOut();
}
