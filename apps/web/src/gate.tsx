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
const PUBLIC_PATHS = new Set(['/privacy']);

export type GateStep = 'loading' | 'auth' | 'name' | 'contacts' | 'app';

/**
 * Which step of sign-in the user is on (same order as the Expo app's auth gate):
 *   signed out            → /phone, /code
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
  if (status === 'needsProfile') return 'name';
  return onboarded ? 'app' : 'contacts';
}

/** Where a step lives when the current page belongs to another step. */
export function gateRedirect(step: GateStep, pathname: string): string | null {
  if (PUBLIC_PATHS.has(pathname)) return null;
  switch (step) {
    case 'loading':
      return null;
    case 'auth':
      return AUTH_PATHS.has(pathname) ? null : '/phone';
    case 'name':
      return pathname === '/name' ? null : '/name';
    case 'contacts':
      return pathname === '/contacts' ? null : '/contacts';
    case 'app':
      return AUTH_PATHS.has(pathname) || pathname === '/name' ? '/' : null;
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
  const pending = useSessionStore((s) => s.pendingHref);
  const redirect = gateRedirect(step, location.pathname);

  const isAppPage =
    !AUTH_PATHS.has(location.pathname) &&
    !PUBLIC_PATHS.has(location.pathname) &&
    !['/name', '/contacts', '/'].includes(location.pathname);
  useEffect(() => {
    if (redirect && isAppPage && step !== 'app' && step !== 'loading') {
      useSessionStore.getState().setPendingHref(location.pathname + location.search);
    }
  }, [redirect, isAppPage, step, location.pathname, location.search]);

  useEffect(() => {
    if (step === 'app' && pending && typeof pending === 'string') {
      useSessionStore.getState().setPendingHref(null);
      void navigate(pending);
    }
  }, [step, pending, navigate]);

  if (step === 'loading') return <PageLoading />;
  if (redirect) return <Navigate to={redirect} replace />;
  return <Outlet />;
}
