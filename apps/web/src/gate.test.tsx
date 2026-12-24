import type { AuthUser } from '@lendshelf/core/firebase';
import { TERMS_VERSION } from '@lendshelf/core/features/terms/terms';
import { useContactsStore } from '@lendshelf/core/stores/contacts';
import { useSessionStore } from '@lendshelf/core/stores/session';
import type { Profile, WithId } from '@lendshelf/core/types/model';
import { render, renderHook, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router';

import { Gate, gateRedirect, useGateStep } from './gate';

const user = { uid: 'u1', phoneNumber: '+919876543210' } as AuthUser;
const profile = { id: 'u1', name: 'Asha' } as unknown as WithId<Profile>;

describe('gateRedirect', () => {
  it('keeps the terms step on /accept-terms', () => {
    expect(gateRedirect('terms', '/')).toBe('/accept-terms');
    expect(gateRedirect('terms', '/loan/abc')).toBe('/accept-terms');
    expect(gateRedirect('terms', '/name')).toBe('/accept-terms');
    expect(gateRedirect('terms', '/accept-terms')).toBeNull();
  });

  it('lets the privacy policy and the terms open at any step', () => {
    for (const step of ['auth', 'terms', 'name', 'contacts', 'app'] as const) {
      expect(gateRedirect(step, '/privacy')).toBeNull();
      expect(gateRedirect(step, '/terms')).toBeNull();
    }
  });

  it('moves on from /accept-terms once the terms are accepted', () => {
    expect(gateRedirect('name', '/accept-terms')).toBe('/name');
    expect(gateRedirect('contacts', '/accept-terms')).toBe('/contacts');
    expect(gateRedirect('app', '/accept-terms')).toBe('/');
    expect(gateRedirect('auth', '/accept-terms')).toBe('/phone');
  });

  it('goes straight to a pending page when a step finishes', () => {
    expect(gateRedirect('app', '/accept-terms', '/loans')).toBe('/loans');
    expect(gateRedirect('app', '/name', '/loan/abc?x=1')).toBe('/loan/abc?x=1');
    expect(gateRedirect('app', '/loans', '/loans')).toBeNull();
  });
});

describe('useGateStep', () => {
  beforeEach(() => {
    useContactsStore.setState({ onboarded: { u1: true } });
    useContactsStore.getState().setCurrentUid('u1');
    useSessionStore.getState().setUser(user);
    useSessionStore.getState().setProfile(profile);
  });

  it('asks an existing user who never accepted the terms', async () => {
    useSessionStore.getState().setUserDoc({});
    const { result } = renderHook(() => useGateStep());
    await waitFor(() => expect(result.current).toBe('terms'));
  });

  it('goes to the app once the current version is accepted', async () => {
    useSessionStore.getState().setUserDoc({ termsVersion: TERMS_VERSION });
    const { result } = renderHook(() => useGateStep());
    await waitFor(() => expect(result.current).toBe('app'));
  });

  it('puts the terms before the name step', async () => {
    useSessionStore.getState().setProfile(null);
    useSessionStore.getState().setUserDoc(null);
    const { result } = renderHook(() => useGateStep());
    await waitFor(() => expect(result.current).toBe('terms'));
    useSessionStore.getState().markTermsAccepted(TERMS_VERSION);
    await waitFor(() => expect(result.current).toBe('name'));
  });
});

describe('Gate', () => {
  function Where() {
    const location = useLocation();
    return <p>at {location.pathname + location.search}</p>;
  }

  it('keeps a shared link (with its query string) through sign-in', async () => {
    useSessionStore.getState().setUser(null);
    useSessionStore.getState().setPendingHref(null);
    useContactsStore.setState({ onboarded: { u1: true } });
    const shared = `/add?title=Dune&url=${encodeURIComponent('https://openlibrary.org/isbn/0441013597')}`;
    const router = createMemoryRouter(
      [{ element: <Gate />, children: [{ path: '*', element: <Where /> }] }],
      { initialEntries: [shared] }
    );
    render(<RouterProvider router={router} />);

    await waitFor(() => expect(router.state.location.pathname).toBe('/phone'));
    expect(useSessionStore.getState().pendingHref).toBe(shared);

    // Signs in: an existing user with a name and the current terms.
    useContactsStore.getState().setCurrentUid('u1');
    useSessionStore.getState().setUser(user);
    useSessionStore.getState().setProfile(profile);
    useSessionStore.getState().setUserDoc({ termsVersion: TERMS_VERSION });

    expect(await screen.findByText(`at ${shared}`)).toBeInTheDocument();
    await waitFor(() => expect(useSessionStore.getState().pendingHref).toBeNull());
  });
});
