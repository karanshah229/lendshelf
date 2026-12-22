import { useLoanPeople } from '@lendshelf/core/features/loans/use-loan-people';
import {
  createShelf,
  declinePendingRequests,
  deleteShelf,
  renameShelf,
  saveSortOrders,
  setShelfPublic,
} from '@lendshelf/core/features/shelves/actions';
import {
  defaultMoveTarget,
  moveShelf,
  nextSortOrder,
} from '@lendshelf/core/features/shelves/logic';
import {
  deleteToPrivateSheet,
  makePrivateSheet,
  requestersToDecline,
  requestsOnItems,
  type SheetCopy,
} from '@lendshelf/core/features/shelves/pending-requests';
import { useUid } from '@lendshelf/core/hooks/use-auth';
import { useMyItems } from '@lendshelf/core/hooks/use-items';
import { useMyLoans } from '@lendshelf/core/hooks/use-loans';
import { useMyShelves } from '@lendshelf/core/hooks/use-shelves';
import { defaultShelfId, type Shelf, type WithId } from '@lendshelf/core/types/model';
import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Page } from '@/components/page';
import { ErrorState } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { toast, toastError } from '@/lib/toast';
import { PendingRequestsDialog } from '@/features/shelves/pending-requests-dialog';
import { books, ShelfCard } from '@/features/shelves/shelf-card';
import { DeleteShelfDialog, ShelfFormDialog } from '@/features/shelves/shelf-dialogs';

type DialogState =
  | { kind: 'none' }
  | { kind: 'create' }
  | { kind: 'rename'; shelf: WithId<Shelf> }
  | { kind: 'delete'; shelf: WithId<Shelf> };

/** Collections: create, rename, reorder, shared/private, delete (moving the books). */
export default function ShelvesPage() {
  const uid = useUid();
  const { shelves, loading, error } = useMyShelves();
  const { items } = useMyItems();
  const [dialog, setDialog] = useState<DialogState>({ kind: 'none' });
  const [dialogKey, setDialogKey] = useState(0);
  const [busy, setBusy] = useState<Record<string, 'visibility' | 'order' | undefined>>({});
  const { incomingRequests } = useMyLoans();
  const people = useLoanPeople(incomingRequests);
  /**
   * Making a collection private, or deleting it into a private one, while some of its books have
   * pending requests (E9): the named confirm, then decline, then `apply` the change.
   */
  const [pendingChange, setPendingChange] = useState<{
    loanIds: string[];
    copy: SheetCopy;
    apply(): Promise<void>;
  } | null>(null);

  /** Open requests on the copies of `shelfId` that people can see now (not hidden). */
  const requestsOnShelf = (shelfId: string) => {
    const shared = items.filter((i) => i.shelfId === shelfId && i.visibility !== 'hidden');
    const requests = requestsOnItems(
      incomingRequests,
      shared.map((i) => i.id)
    );
    return { shared, declines: requestersToDecline(requests, people.name) };
  };

  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const i of items) m[i.shelfId] = (m[i.shelfId] ?? 0) + 1;
    return m;
  }, [items]);

  const open = (d: DialogState) => {
    setDialogKey((k) => k + 1);
    setDialog(d);
  };
  const closeDialog = (o: boolean) => {
    if (!o) setDialog({ kind: 'none' });
  };

  /** Throws (after a toast) so the confirm can stay open to retry. */
  const applyPublic = async (shelf: WithId<Shelf>, isPublic: boolean) => {
    setBusy((b) => ({ ...b, [shelf.id]: 'visibility' }));
    try {
      await setShelfPublic(shelf.id, isPublic);
      toast.success(
        isPublic
          ? `${shelf.name} is shared with people who have your number saved`
          : `${shelf.name} is now private`
      );
    } catch (e) {
      toastError(e);
      throw e;
    } finally {
      setBusy((b) => ({ ...b, [shelf.id]: undefined }));
    }
  };

  const togglePublic = (shelf: WithId<Shelf>, isPublic: boolean) => {
    if (!isPublic) {
      const { shared, declines } = requestsOnShelf(shelf.id);
      if (declines.length) {
        setPendingChange({
          loanIds: declines.map((d) => d.loanId),
          copy: makePrivateSheet(shelf.name, shared.length, declines),
          apply: () => applyPublic(shelf, false),
        });
        return;
      }
    }
    void applyPublic(shelf, isPublic).catch(() => undefined);
  };

  const move = async (shelf: WithId<Shelf>, direction: 'up' | 'down') => {
    const updates = moveShelf(shelves, shelf.id, direction);
    if (!updates.length) return;
    setBusy((b) => ({ ...b, [shelf.id]: 'order' }));
    try {
      await saveSortOrders(updates);
    } catch (e) {
      toastError(e);
    } finally {
      setBusy((b) => ({ ...b, [shelf.id]: undefined }));
    }
  };

  const deleteWithMove = async (shelf: WithId<Shelf>, moveTo: string) => {
    const target = shelves.find((s) => s.id === moveTo);
    const remove = async () => {
      try {
        const res = await deleteShelf(shelf.id, moveTo);
        toast.success(
          res.moved
            ? `Deleted ${shelf.name}. ${books(res.moved)} moved to ${target?.name ?? 'another collection'}.`
            : `Deleted ${shelf.name}`
        );
      } catch (e) {
        toastError(e);
        throw e;
      }
    };
    // Shared → private: the books disappear for requesters, so name and decline them first, as
    // Make private does (E9). The delete dialog closes; the requests confirm opens.
    if (shelf.isPublic && target && !target.isPublic) {
      const { declines } = requestsOnShelf(shelf.id);
      if (declines.length) {
        setPendingChange({
          loanIds: declines.map((d) => d.loanId),
          copy: deleteToPrivateSheet(shelf.name, target.name, declines),
          apply: remove,
        });
        return;
      }
    }
    await remove();
  };

  return (
    <Page
      title="Collections"
      back="/my-books"
      width="narrow"
      description="Shared collections are visible to people who have your number saved. Private ones are just for you."
      actions={
        <Button onClick={() => open({ kind: 'create' })}>
          <Plus aria-hidden />
          <span className="hidden sm:inline">New collection</span>
          <span className="sr-only sm:hidden">New collection</span>
        </Button>
      }
    >
      {loading ? (
        <div role="status" aria-label="Loading" className="flex flex-col gap-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-28 w-full rounded-xl" />
          ))}
        </div>
      ) : error ? (
        <ErrorState />
      ) : (
        <ul className="flex flex-col gap-3">
          {shelves.map((shelf, index) => (
            <ShelfCard
              key={shelf.id}
              shelf={shelf}
              count={counts[shelf.id] ?? 0}
              first={index === 0}
              last={index === shelves.length - 1}
              onlyOne={shelves.length === 1}
              busy={busy[shelf.id]}
              onTogglePublic={(v) => togglePublic(shelf, v)}
              onMove={(d) => void move(shelf, d)}
              onRename={() => open({ kind: 'rename', shelf })}
              onDelete={() => open({ kind: 'delete', shelf })}
            />
          ))}
        </ul>
      )}

      <Button variant="outline" onClick={() => open({ kind: 'create' })} className="border-dashed">
        <Plus aria-hidden />
        New collection
      </Button>

      {dialog.kind === 'create' || dialog.kind === 'rename' ? (
        <ShelfFormDialog
          key={dialogKey}
          open
          onOpenChange={closeDialog}
          shelves={shelves}
          editing={dialog.kind === 'rename' ? dialog.shelf : null}
          onSubmit={async (v) => {
            try {
              if (dialog.kind === 'rename') {
                await renameShelf(dialog.shelf.id, v.name);
                toast.success('Collection renamed');
              } else {
                await createShelf({
                  uid,
                  name: v.name,
                  isPublic: v.isPublic,
                  sortOrder: nextSortOrder(shelves),
                });
                toast.success(`Created ${v.name}`);
              }
            } catch (e) {
              toastError(e);
              throw e;
            }
          }}
        />
      ) : null}

      <PendingRequestsDialog
        copy={pendingChange?.copy ?? null}
        onClose={() => setPendingChange(null)}
        onConfirm={async () => {
          if (!pendingChange) return;
          try {
            // Decline first (`notLending`), then apply: nobody gets "Copy not found".
            await declinePendingRequests(pendingChange.loanIds);
          } catch (e) {
            toastError(e);
            throw e;
          }
          await pendingChange.apply();
        }}
      />

      {dialog.kind === 'delete' ? (
        <DeleteShelfDialog
          key={dialogKey}
          open
          onOpenChange={closeDialog}
          shelf={dialog.shelf}
          others={shelves.filter((s) => s.id !== dialog.shelf.id)}
          count={counts[dialog.shelf.id] ?? 0}
          initialTargetId={defaultMoveTarget(shelves, dialog.shelf.id, defaultShelfId(uid))}
          onConfirm={(moveTo) => deleteWithMove(dialog.shelf, moveTo)}
        />
      ) : null}
    </Page>
  );
}
