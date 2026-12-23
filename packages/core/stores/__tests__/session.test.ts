import { appGuardRedirect, selectStatus, useSessionStore } from '../session';
import type { AuthUser } from '../../firebase';
import { TERMS_VERSION } from '../../features/terms/terms';
import type { Profile, WithId } from '../../types/model';

const user = { uid: 'u1', phoneNumber: '+919000000001' } as unknown as AuthUser;
const profile = { id: 'u1', name: 'Asha' } as unknown as WithId<Profile>;
const status = () => selectStatus(useSessionStore.getState());

/** Signed in, terms accepted, with the given profile. */
function signedIn(p: WithId<Profile> | null = profile) {
  useSessionStore.getState().setUser(user);
  useSessionStore.getState().setUserDoc({ termsVersion: TERMS_VERSION });
  useSessionStore.getState().setProfile(p);
}

describe('session store while deleting the account', () => {
  beforeEach(() => signedIn());

  it('routes to onboarding when the profile disappears normally', () => {
    useSessionStore.getState().setProfile(null);
    expect(selectStatus(useSessionStore.getState())).toBe('needsProfile');
  });

  it('stays on the name step while the profile has no name yet (onUserCreated stub)', () => {
    useSessionStore.getState().setProfile({ id: 'u1' } as unknown as WithId<Profile>);
    expect(selectStatus(useSessionStore.getState())).toBe('needsProfile');
    useSessionStore.getState().setProfile({ id: 'u1', name: '  ' } as unknown as WithId<Profile>);
    expect(selectStatus(useSessionStore.getState())).toBe('needsProfile');
  });

  it('keeps the profile (and the app) while the account is being deleted', () => {
    useSessionStore.getState().setDeletingAccount(true);
    useSessionStore.getState().setProfile(null);
    expect(useSessionStore.getState().profile).toBe(profile);
    expect(selectStatus(useSessionStore.getState())).toBe('ready');
  });

  it('keeps the accepted terms (no terms screen) while the account is being deleted', () => {
    useSessionStore.getState().setDeletingAccount(true);
    useSessionStore.getState().setUserDoc(null);
    expect(useSessionStore.getState().termsVersion).toBe(TERMS_VERSION);
    expect(status()).toBe('ready');
  });

  it('clears the flag on sign-out', () => {
    useSessionStore.getState().setDeletingAccount(true);
    useSessionStore.getState().setUser(null);
    expect(useSessionStore.getState().deletingAccount).toBe(false);
    expect(selectStatus(useSessionStore.getState())).toBe('signedOut');
  });
});

describe('pending deep-link target', () => {
  const href = { pathname: '/loan/[loanId]', params: { loanId: 'l1' } } as const;

  it('is kept while signed out and through sign-in', () => {
    useSessionStore.getState().setUser(null);
    useSessionStore.getState().setPendingHref(href);
    signedIn();
    expect(useSessionStore.getState().pendingHref).toEqual(href);
    useSessionStore.getState().setPendingHref(null);
    expect(useSessionStore.getState().pendingHref).toBeNull();
  });

  it('is dropped when the signed-in user signs out', () => {
    useSessionStore.getState().setUser(user);
    useSessionStore.getState().setPendingHref(href);
    useSessionStore.getState().setUser(null);
    expect(useSessionStore.getState().pendingHref).toBeNull();
  });
});

describe('redirect for a blocked signed-in route', () => {
  it('is a plain path, so the blocked route’s params (e.g. ?loanId=) are not carried over', () => {
    expect(appGuardRedirect('ready', true)).toBe('/contacts');
    expect(appGuardRedirect('signedOut', false)).toBe('/phone');
    expect(appGuardRedirect('signedOut', true)).toBe('/phone');
    expect(appGuardRedirect('ready', false)).toBeUndefined();
    expect(appGuardRedirect('needsProfile', false)).toBeUndefined();
    expect(appGuardRedirect('needsTerms', false)).toBe('/accept-terms');
    expect(appGuardRedirect('needsTerms', true)).toBe('/accept-terms');
  });

  it('keeps the link itself as the pending target until the contacts step is done', () => {
    const href = { pathname: '/loan/[loanId]', params: { loanId: 'l9' } } as const;
    signedIn();
    useSessionStore.getState().setPendingHref(href);
    expect(appGuardRedirect(selectStatus(useSessionStore.getState()), true)).toBe('/contacts');
    expect(useSessionStore.getState().pendingHref).toEqual(href);
  });
});

describe('terms of use step', () => {
  beforeEach(() => useSessionStore.getState().setUser(user));

  it('waits for both the profile and users/{uid}', () => {
    expect(status()).toBe('loading');
    useSessionStore.getState().setProfile(profile);
    expect(status()).toBe('loading');
    useSessionStore.getState().setUserDoc({ termsVersion: TERMS_VERSION });
    expect(status()).toBe('ready');
  });

  it('comes before the name step for a new user', () => {
    useSessionStore.getState().setProfile(null);
    // The auth trigger may not have written users/{uid} yet.
    useSessionStore.getState().setUserDoc(null);
    expect(status()).toBe('needsTerms');
    useSessionStore.getState().markTermsAccepted(TERMS_VERSION);
    expect(status()).toBe('needsProfile');
  });

  it('is asked of existing users who never accepted', () => {
    useSessionStore.getState().setProfile(profile);
    useSessionStore.getState().setUserDoc({});
    expect(status()).toBe('needsTerms');
  });

  it('is asked again when the accepted version is older than the current one', () => {
    useSessionStore.getState().setProfile(profile);
    useSessionStore.getState().setUserDoc({ termsVersion: TERMS_VERSION - 1 });
    expect(status()).toBe('needsTerms');
    useSessionStore.getState().setUserDoc({ termsVersion: TERMS_VERSION + 1 });
    expect(status()).toBe('ready');
  });

  it('moves on once accepted, even if an older snapshot arrives afterwards', () => {
    useSessionStore.getState().setProfile(profile);
    useSessionStore.getState().setUserDoc({});
    useSessionStore.getState().markTermsAccepted(TERMS_VERSION);
    useSessionStore.getState().setUserDoc({});
    expect(status()).toBe('ready');
  });

  it('forgets an acceptance made by the previous account', () => {
    useSessionStore.getState().markTermsAccepted(TERMS_VERSION);
    useSessionStore.getState().setUser(null);
    useSessionStore.getState().setUser(user);
    useSessionStore.getState().setProfile(profile);
    useSessionStore.getState().setUserDoc(null);
    expect(status()).toBe('needsTerms');
  });

  it('keeps the "declined" note through sign-out, and accepting clears it', () => {
    useSessionStore.getState().setTermsDeclined(true);
    useSessionStore.getState().setUser(null);
    expect(useSessionStore.getState().termsDeclined).toBe(true);
    useSessionStore.getState().setUser(user);
    useSessionStore.getState().markTermsAccepted(TERMS_VERSION);
    expect(useSessionStore.getState().termsDeclined).toBe(false);
  });
});
