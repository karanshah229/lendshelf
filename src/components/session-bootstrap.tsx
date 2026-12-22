import { useContactsAutoResync } from '@/features/contacts/use-auto-resync';
import { useSessionBootstrap } from '@lendshelf/core/hooks/use-session-bootstrap';
import { selectStatus, useSessionStore } from '@lendshelf/core/stores/session';

/**
 * Keeps the session store in sync with Firebase (see `useSessionBootstrap`). Also re-syncs
 * contacts silently on open and on foreground, at most once a day and native only (UX §E13).
 * Renders nothing.
 */
export function SessionBootstrap() {
  useSessionBootstrap();
  const uid = useSessionStore((s) => s.user?.uid);
  const ready = useSessionStore((s) => selectStatus(s) === 'ready');
  useContactsAutoResync(uid, ready);
  return null;
}
