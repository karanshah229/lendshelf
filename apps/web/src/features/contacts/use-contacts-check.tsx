import { newPeopleLine } from '@lendshelf/core/features/contacts/resync';
import {
  contactsResultCopy,
  type ContactsResultCopy,
} from '@lendshelf/core/features/first-run/first-run';
import { useNetworkItems } from '@lendshelf/core/hooks/use-items';
import { useLinks } from '@lendshelf/core/hooks/use-links';
import type { SyncedLink } from '@lendshelf/core/lib/api';
import { formatPhone } from '@lendshelf/core/lib/phone';
import { useContactsStore } from '@lendshelf/core/stores/contacts';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';

import { peopleOnLendShelf, useManualSync } from './use-manual-sync';

/** Name as saved in my contacts, else their profile name, else the number. */
const nameOf = (saved: Record<string, string>, l: SyncedLink) =>
  saved[l.ownerPhone] ?? l.name ?? formatPhone(l.ownerPhone);

/**
 * "Check my contacts" on the contacts page: runs the sync and keeps this visit's outcome — the
 * people found, the result copy, "2 new: …", the error, and a line for screen readers.
 */
export function useContactsCheck() {
  const nameByPhone = useContactsStore((s) => s.nameByPhone);
  /** The people the sync on this visit found (null: no sync finished yet). */
  const [found, setFound] = useState<SyncedLink[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [newLine, setNewLine] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const { sync, element: syncAnywayDialog } = useManualSync();
  const { links } = useLinks();
  const { items: networkItems, loading: itemsLoading } = useNetworkItems();

  const fail = (message: string) => {
    setError(message);
    setStatus(message);
  };

  const run = useCallback(async () => {
    setError(null);
    setStatus('Checking your contacts…');
    const res = await sync();
    if (res.status === 'error') return fail(res.message);
    // Nothing to send: the hand-made list is empty.
    if (res.status !== 'synced') return fail('Add a contact first.');
    setFound(res.links);
    const saved = useContactsStore.getState().nameByPhone;
    setNewLine(newPeopleLine(res.newLinks.map((l) => nameOf(saved, l))));
    setStatus(`Contacts checked · ${peopleOnLendShelf(res.links.length)}`);
    if (res.truncated) toast.warning('Only the first 5,000 numbers were checked.');
  }, [sync]);

  const foundNames = (found ?? []).map((l) => nameOf(nameByPhone, l));
  // Book count from the live listener once it has caught up with the sync.
  const circleReady = !itemsLoading && links.length >= foundNames.length;
  const result: ContactsResultCopy | null =
    found && !error
      ? contactsResultCopy({
          names: foundNames,
          bookCount: circleReady ? networkItems.length : null,
        })
      : null;

  return {
    run,
    synced: found !== null,
    foundNames,
    result,
    error,
    newLine,
    status,
    syncAnywayDialog,
  };
}
