/**
 * Signed-in user, their profile and their links (people they have saved). Fed by
 * `<SessionBootstrap />` in the root layout; read through hooks in `@/hooks`.
 */
import type { AppPath } from '../platform';
import { create } from 'zustand';

import type { AuthUser } from '../firebase';
import { hasAcceptedTerms } from '../features/terms/terms';
import type { Link, Profile, UserDoc, WithId } from '../types/model';

/**
 * Where the user is in sign-in: phone and code (`signedOut`), the terms of use (`needsTerms`),
 * the name step (`needsProfile`), then the app (`ready`; the contacts step is per device).
 */
export type SessionStatus = 'loading' | 'signedOut' | 'needsTerms' | 'needsProfile' | 'ready';

export interface SessionState {
  user: AuthUser | null;
  authLoading: boolean;
  profile: WithId<Profile> | null;
  profileLoading: boolean;
  /** `users/{uid}.termsVersion`: the terms of use version last accepted (null: none yet). */
  termsVersion: number | null;
  /** True until the first snapshot of `users/{uid}` arrives. */
  userDocLoading: boolean;
  /**
   * The version accepted in this session, set as soon as `acceptTerms` succeeds so the gate
   * moves on without waiting for the `users/{uid}` snapshot (which may still be an older one).
   */
  termsAcceptedHere: number | null;
  /**
   * Set when the user declined the terms and was signed out, so the phone step can say why.
   * Kept through sign-out; cleared by the phone step.
   */
  termsDeclined: boolean;
  /** links where viewerId == me (one shared listener for the whole app). */
  links: WithId<Link>[];
  linksLoading: boolean;
  linksError: Error | null;
  /**
   * True while deleteAccount runs. The server removes the profile before the Auth user, so
   * without this the app would briefly route to the "What's your name?" onboarding screen
   * (and finishing it would recreate data for the account being deleted).
   */
  deletingAccount: boolean;
  /**
   * A screen to open once the app is usable: a push tap or `lendshelf://` link that arrived while
   * signed out or mid-onboarding (UX §F1 rule 4). Opened and cleared by the signed-in layout.
   */
  pendingHref: AppPath | null;
  setPendingHref(href: AppPath | null): void;
  setUser(user: AuthUser | null): void;
  setDeletingAccount(deleting: boolean): void;
  setProfile(profile: WithId<Profile> | null): void;
  setUserDoc(userDoc: Pick<UserDoc, 'termsVersion'> | null): void;
  markTermsAccepted(version: number): void;
  setTermsDeclined(declined: boolean): void;
  setLinks(links: WithId<Link>[], error?: Error | null): void;
}

export const useSessionStore = create<SessionState>()((set, get) => ({
  user: null,
  authLoading: true,
  profile: null,
  profileLoading: false,
  termsVersion: null,
  userDocLoading: false,
  termsAcceptedHere: null,
  termsDeclined: false,
  links: [],
  linksLoading: false,
  linksError: null,
  deletingAccount: false,
  pendingHref: null,
  setPendingHref(pendingHref) {
    set({ pendingHref });
  },
  setUser(user) {
    // Signing out drops a target meant for the previous account; one kept while signed out stays.
    const signingOut = !user && !!get().user;
    set({
      ...(signingOut ? { pendingHref: null } : {}),
      deletingAccount: false,
      user,
      authLoading: false,
      profile: null,
      profileLoading: !!user,
      termsVersion: null,
      userDocLoading: !!user,
      termsAcceptedHere: null,
      links: [],
      linksLoading: !!user,
      linksError: null,
    });
  },
  setProfile(profile) {
    // Keep the last profile while the account is being deleted (see deletingAccount).
    if (!profile && get().deletingAccount) set({ profileLoading: false });
    else set({ profile, profileLoading: false });
  },
  setUserDoc(userDoc) {
    // Deleting the account removes users/{uid} too: keep the last value so the terms screen
    // doesn't flash before sign-out (see deletingAccount).
    if (!userDoc && get().deletingAccount) set({ userDocLoading: false });
    else set({ termsVersion: userDoc?.termsVersion ?? null, userDocLoading: false });
  },
  markTermsAccepted(termsAcceptedHere) {
    set({ termsAcceptedHere, termsDeclined: false });
  },
  setTermsDeclined(termsDeclined) {
    set({ termsDeclined });
  },
  setDeletingAccount(deletingAccount) {
    set({ deletingAccount });
  },
  setLinks(links, error = null) {
    set({ links, linksLoading: false, linksError: error });
  },
}));

export function selectStatus(s: SessionState): SessionStatus {
  if (s.authLoading) return 'loading';
  if (!s.user) return 'signedOut';
  if (s.profileLoading || s.userDocLoading) return 'loading';
  // Everyone, new or not, accepts the current terms before the name step; a newer version
  // asks again.
  if (!hasAcceptedTerms(s.termsVersion) && !hasAcceptedTerms(s.termsAcceptedHere)) {
    return 'needsTerms';
  }
  // A new user has no named profile until the name step (completeProfile) writes it; until
  // then the app shows that step.
  return s.profile?.name?.trim() ? 'ready' : 'needsProfile';
}

/**
 * Where a blocked signed-in route (`(app)`) sends the user. Always a plain path: Expo Router's
 * own fallback carries the blocked route's params along, so a link to `/loan/abc` opened before
 * the contacts step landed on `/contacts?loanId=abc`. The link itself is kept as `pendingHref`
 * and opened once the step is done (F1 rule 4).
 */
export function appGuardRedirect(
  status: SessionStatus,
  needsContacts: boolean
): '/phone' | '/accept-terms' | '/contacts' | undefined {
  if (status === 'signedOut') return '/phone';
  if (status === 'needsTerms') return '/accept-terms';
  if (status === 'ready' && needsContacts) return '/contacts';
  return undefined;
}

/** Current uid outside React (throws when signed out; only call from signed-in screens). */
export function requireUid(): string {
  const uid = useSessionStore.getState().user?.uid;
  if (!uid) throw new Error('Not signed in');
  return uid;
}
