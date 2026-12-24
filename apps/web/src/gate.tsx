import {
  isOnboarded,
  useContactsHydrated,
  useContactsStore,
} from '@lendshelf/core/stores/contacts';
import { selectStatus, useSessionStore } from '@lendshelf/core/stores/session';
import { useEffect } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router';

import { PageLoading } from '@/components/states';

const AUTH_PATHS = new Set(['/phone', '/code']);
/** Pages anyone can open, signed in or not. */
const PUBLIC_PATHS = new Set(['/privacy', '/terms']);
/** The sign-in steps after the code. */
const STEP_PATHS = ['/accept-terms', '/name', '/contacts'];

export type GateStep = 'loading' | 'auth' | 'terms' | 'name' | 'contacts' | 'app';

/**
 * Which step of sign-in the user is on (same order as the Expo app's auth gate):
 *   signed out            → /phone, /code
 *   current terms of use not accepted → /accept-terms
 *   signed in, no name    → /name
 *   name, contacts step not done in this browser → /contacts
 *   otherwise             → the app
 */
export function useGateStep(): GateStep {
  const status = useSessionStore(selectStatus);
  const uid = useSessionStore((s) => s.user?.uid);
  const hydrated = useContactsHydrated();
  const onboarded = useContactsStore((s) => isOnboarded(s.onboarded, uid));
  if (status === 'loading' || !hydrated) return 'loading';
  if (status === 'signedOut') return 'auth';
  if (status === 'needsTerms') return 'terms';
  if (status === 'needsProfile') return 'name';
  return onboarded ? 'app' : 'contacts';
}

/**
 * Where a step lives when the current page belongs to another step. Leaving a sign-in step for
 * the app goes straight to the page kept as pending (a link opened before the step), so no
 * second redirect to Home races it.
 */
export function gateRedirect(
  step: GateStep,
  pathname: string,
  pending: string | null = null
): string | null {
  if (PUBLIC_PATHS.has(pathname)) return null;
  switch (step) {
    case 'loading':
      return null;
    case 'auth':
      return AUTH_PATHS.has(pathname) ? null : '/phone';
    case 'terms':
      return pathname === '/accept-terms' ? null : '/accept-terms';
    case 'name':
      return pathname === '/name' ? null : '/name';
    case 'contacts':
      return pathname === '/contacts' ? null : '/contacts';
    case 'app':
      return AUTH_PATHS.has(pathname) || pathname === '/name' || pathname === '/accept-terms'
        ? (pending ?? '/')
        : null;
  }
}

/**
 * Keeps each page behind its step. A link into the app opened before sign-in (or before the
 * contacts step) is kept as the session's pending page and opened once the app is usable.
 */
export function Gate() {
  const step = useGateStep();
  const location = useLocation();
  const navigate = useNavigate();
  const pendingHref = useSessionStore((s) => s.pendingHref);
  const pending = typeof pendingHref === 'string' ? pendingHref : null;
  const redirect = gateRedirect(step, location.pathname, pending);
  const here = location.pathname + location.search;

  const isAppPage =
    !AUTH_PATHS.has(location.pathname) &&
    !PUBLIC_PATHS.has(location.pathname) &&
    ![...STEP_PATHS, '/'].includes(location.pathname);
  useEffect(() => {
    if (redirect && isAppPage && step !== 'app' && step !== 'loading') {
      useSessionStore.getState().setPendingHref(location.pathname + location.search);
    }
  }, [redirect, isAppPage, step, location.pathname, location.search]);

  // Once the app is usable, open the pending page (unless the redirect above already goes
  // there) and forget it only after arriving, so the redirect's target doesn't change mid-way.
  useEffect(() => {
    if (step !== 'app' || !pending) return;
    if (here === pending) useSessionStore.getState().setPendingHref(null);
    else if (!redirect) void navigate(pending);
  }, [step, pending, redirect, here, navigate]);

  if (step === 'loading') return <PageLoading />;
  if (redirect) return <Navigate to={redirect} replace />;
  return <Outlet />;
}
