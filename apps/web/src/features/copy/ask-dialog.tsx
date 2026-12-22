/**
 * "Ask to borrow": creates the request (requestLoan), then opens WhatsApp with a prefilled
 * message to the owner, as the phone app's AskDialog does. Used by Home, Browse, the Book page
 * and the Copy page.
 *
 * R14: warns when I already asked someone else for this Book, or already have it.
 * Retry after a lost response (E4): `already-exists` opens my existing request's Loan page and
 * still opens WhatsApp, so the ask is never lost.
 */
import type { AskTarget } from '@lendshelf/core/features/copy/ask-target';
import {
  askConflict,
  askConflictText,
  existingRequestFor,
} from '@lendshelf/core/features/loans/requests';
import { useLoanPeople } from '@lendshelf/core/features/loans/use-loan-people';
import { askForPushInContext } from '@lendshelf/core/features/push-ask/ask';
import { shortName } from '@lendshelf/core/features/shared/people';
import { openWhatsApp } from '@lendshelf/core/features/shared/whatsapp-open';
import { useProfile, useUid } from '@lendshelf/core/hooks/use-auth';
import { useItem } from '@lendshelf/core/hooks/use-items';
import { useMyLoans } from '@lendshelf/core/hooks/use-loans';
import { api } from '@lendshelf/core/lib/api';
import { errorCode } from '@lendshelf/core/lib/errors';
import { askMessage } from '@lendshelf/core/lib/whatsapp';
import { CircleAlert, MessageCircle } from 'lucide-react';
import { useId, useState } from 'react';
import { useNavigate } from 'react-router';

import { BookCover } from '@/components/book-cover';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/misc';
import { Textarea } from '@/components/ui/textarea';
import { toast, toastError } from '@/lib/toast';

export type { AskTarget } from '@lendshelf/core/features/copy/ask-target';

export const MESSAGE_LIMIT = 500;

/**
 * CONTRACT (used by Home, Browse, Book, Person and the Copy page): the "Ask <first name> to
 * borrow" dialog. Open while `target` is set.
 */
export function AskDialog({
  target,
  onOpenChange,
  onSent,
}: {
  /** The copy to ask for; `null` closes the dialog. */
  target: AskTarget | null;
  onOpenChange(open: boolean): void;
  onSent?(loanId: string): void;
}) {
  const navigate = useNavigate();
  const noteId = useId();
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const { profile: ownerProfile } = useProfile(target?.ownerId);
  const uid = useUid();
  const { asBorrower } = useMyLoans();
  const { item } = useItem(target && !target.workId ? target.itemId : null);
  const conflict = target
    ? askConflict({ itemId: target.itemId, workId: target.workId ?? item?.workId }, uid, asBorrower)
    : null;
  const people = useLoanPeople(conflict ? [conflict.loan] : []);

  const finish = () => {
    onOpenChange(false);
    setNote('');
  };
  const close = () => {
    if (!sending) finish();
  };

  const send = async () => {
    if (!target || sending) return;
    setSending(true);
    const trimmed = note.trim();
    const message = askMessage({
      ownerName: ownerProfile?.name,
      title: target.title,
      note: trimmed,
    });
    try {
      const res = await api.requestLoan({
        itemId: target.itemId,
        ...(trimmed ? { message: trimmed } : {}),
      });
      toast.success('Request sent', {
        description: `${target.ownerName} can accept it in LendShelf.`,
      });
      onSent?.(res.loanId);
      finish();
      void askForPushInContext('request', { name: target.ownerName, title: target.title });
      if (res.ownerPhone) await openWhatsApp(res.ownerPhone, message);
    } catch (e) {
      const existing =
        errorCode(e) === 'already-exists'
          ? existingRequestFor(target.itemId, uid, asBorrower)
          : null;
      if (existing) {
        // The first try went through and only the response was lost: open that request.
        onSent?.(existing.id);
        finish();
        void navigate(`/loan/${existing.id}`);
        if (existing.ownerPhone) await openWhatsApp(existing.ownerPhone, message);
      } else {
        toastError(e, 'Couldn’t send the request.');
      }
    } finally {
      setSending(false);
    }
  };

  const pickup = ownerProfile?.pickupNote?.trim();
  const first = target ? shortName(target.ownerName) || target.ownerName : '';

  return (
    <Dialog open={!!target} onOpenChange={(open) => (open ? onOpenChange(true) : close())}>
      <DialogContent
        showClose={!sending}
        onEscapeKeyDown={(e) => sending && e.preventDefault()}
        onInteractOutside={(e) => sending && e.preventDefault()}
        className="max-w-md"
      >
        <DialogTitle className="pr-8 text-xl">
          {target ? `Ask ${first} to borrow` : 'Ask to borrow'}
        </DialogTitle>
        <DialogDescription className="sr-only">
          Sends a borrow request, then opens WhatsApp.
        </DialogDescription>
        {target ? (
          <div className="flex items-center gap-3 rounded-lg border bg-muted/40 p-3">
            <BookCover uri={target.coverUrl} title={target.title} size="xs" />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="line-clamp-2 font-semibold">{target.title}</span>
              {pickup ? (
                <span className="line-clamp-2 text-xs text-muted-foreground">Pickup: {pickup}</span>
              ) : null}
            </div>
          </div>
        ) : null}
        {conflict ? (
          <div
            role="alert"
            className="flex gap-2 rounded-lg border border-amber-500/50 bg-amber-500/10 p-3"
          >
            <CircleAlert
              className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-400"
              aria-hidden
            />
            <p className="flex-1 text-sm leading-5">
              {askConflictText(conflict.kind, people.name(conflict.loan))}
            </p>
          </div>
        ) : null}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={noteId} className="sr-only">
            Note to the owner
          </Label>
          <Textarea
            id={noteId}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                void send();
              }
            }}
            placeholder="Add a note (optional), e.g. when you could pick it up"
            rows={3}
            maxLength={MESSAGE_LIMIT}
            disabled={sending}
          />
          {note.length > MESSAGE_LIMIT - 100 ? (
            <span className="self-end text-xs text-muted-foreground" aria-live="polite">
              {note.length}/{MESSAGE_LIMIT}
            </span>
          ) : null}
        </div>
        <div className="flex flex-col gap-2">
          <Button onClick={() => void send()} disabled={sending || !target}>
            {sending ? <Spinner label="Sending request" /> : <MessageCircle aria-hidden />}
            {sending ? 'Sending…' : 'Send request'}
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            Then WhatsApp opens so you can say hi.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
