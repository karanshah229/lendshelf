/**
 * "Sync now" (Me, Contacts page): one `syncContacts` call, then, if the server's shrink guard
 * kept people instead of removing them, the "Your contacts look incomplete" dialog:
 * Keep everyone, or Remove them (resent with `replace: true`).
 *
 *   const manual = useManualSync();
 *   const outcome = await manual.sync();
 *   return <>{…}{manual.element}</>;
 */
import { afterSync, syncAnywayCopy } from '@lendshelf/core/features/contacts/resync';
import { syncErrorText } from '@lendshelf/core/features/first-run/first-run';
import { errorCode } from '@lendshelf/core/lib/errors';
import { syncContactsNow, type SyncOutcome } from '@lendshelf/core/lib/sync-contacts';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/misc';

export type ManualSyncResult = SyncOutcome | { status: 'error'; message: string };

/** "3 people on LendShelf". */
export const peopleOnLendShelf = (n: number) =>
  `${n} ${n === 1 ? 'person' : 'people'} on LendShelf`;

export function useManualSync() {
  const [skipped, setSkipped] = useState<number | null>(null);
  const [removing, setRemoving] = useState(false);

  /** Syncs; failures come back as `{ status: 'error', message }` for the caller to show. */
  const sync = useCallback(async (): Promise<ManualSyncResult> => {
    try {
      const res = await syncContactsNow();
      if (res.status === 'synced' && afterSync('manual', res.skippedRemovals) === 'askSyncAnyway') {
        setSkipped(res.skippedRemovals);
      }
      return res;
    } catch (e) {
      return { status: 'error', message: syncErrorText(errorCode(e)) };
    }
  }, []);

  const removeThem = async () => {
    setRemoving(true);
    try {
      const res = await syncContactsNow({ replace: true });
      if (res.status === 'synced') {
        toast.success(`Contacts synced · ${peopleOnLendShelf(res.links.length)}`);
      }
      setSkipped(null);
    } catch (e) {
      toast.error(syncErrorText(errorCode(e)));
    } finally {
      setRemoving(false);
    }
  };

  const copy = syncAnywayCopy(skipped ?? 0);
  const element = (
    <AlertDialog
      open={skipped !== null}
      onOpenChange={(open) => {
        if (!open && !removing) setSkipped(null);
      }}
    >
      {skipped === null ? null : (
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{copy.title}</AlertDialogTitle>
            <AlertDialogDescription>{copy.body}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              variant="outline"
              disabled={removing}
              onClick={() => void removeThem()}
              aria-label={`Remove ${skipped} ${skipped === 1 ? 'person' : 'people'} from your circle`}
            >
              {removing ? <Spinner label="Removing" /> : null}
              {removing ? 'Removing…' : 'Remove them'}
            </Button>
            <Button disabled={removing} onClick={() => setSkipped(null)}>
              Keep everyone
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      )}
    </AlertDialog>
  );

  return { sync, element, syncAnywayOpen: skipped !== null };
}
