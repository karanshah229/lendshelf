/**
 * Named confirm for sharing changes that affect pending requests (UX §E9, §F3, C12): hide, move
 * to a private collection, make a collection private (confirm or cancel), and Not lending
 * (Decline, the default, or Keep).
 */
import type { SheetCopy } from '@lendshelf/core/features/shelves/pending-requests';
import { LoaderCircle } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export function PendingRequestsDialog({
  copy,
  onClose,
  onConfirm,
  onKeep,
}: {
  /** The dialog's text; `null` closes it. */
  copy: SheetCopy | null;
  onClose(): void;
  /** Declines, then applies the change. Resolve to close; throw to keep it open. */
  onConfirm(): Promise<void>;
  /** Not lending only: apply the change and keep the requests. */
  onKeep?(): Promise<void>;
}) {
  const [busy, setBusy] = useState<'confirm' | 'keep' | null>(null);

  const run = async (which: 'confirm' | 'keep', fn: () => Promise<void>) => {
    setBusy(which);
    try {
      await fn();
      onClose();
    } catch {
      // The caller showed the error; stay open to retry.
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open={!!copy} onOpenChange={(o) => !o && !busy && onClose()}>
      {copy ? (
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{copy.title}</DialogTitle>
            <DialogDescription>{copy.description}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col gap-2 sm:flex-col">
            <Button disabled={!!busy} onClick={() => void run('confirm', onConfirm)}>
              {busy === 'confirm' ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
              {busy === 'confirm' ? 'Declining…' : copy.confirm}
            </Button>
            {copy.keep && onKeep ? (
              <Button variant="outline" disabled={!!busy} onClick={() => void run('keep', onKeep)}>
                {busy === 'keep' ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
                {copy.keep}
              </Button>
            ) : (
              <Button variant="outline" disabled={!!busy} onClick={onClose}>
                Cancel
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
