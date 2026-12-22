/**
 * Confirm dialogs, the due-date dialog, the decline dialog and the WhatsApp success dialog for
 * loan actions. One hook, so the Needs-you cards, the Loans rows and the Loan page behave the
 * same (the phone app's bottom sheets, as dialogs):
 *
 *   const sheets = useLoanSheets();
 *   sheets.confirm('gotItBack', loan);   // "are you sure?" first
 *   sheets.gotItBackNow(loan);           // straight away (only on the says-returned card)
 *   return <>{…}{sheets.element}</>;
 */
import { dueDateFields, NO_DUE_DATE_HINT } from '@lendshelf/core/features/loans/due-dates';
import {
  acceptedMessage,
  declinedMessage,
  dueChangedMessage,
  notBackYetMessage,
  openWhatsApp,
  requestReplyMessage,
  wentElsewhereMessage,
} from '@lendshelf/core/features/loans/messages';
import {
  acceptAlreadyDone,
  acceptDeclinesWarning,
  DECLINE_REASONS,
  otherRequestsForCopy,
} from '@lendshelf/core/features/loans/requests';
import {
  STALE_CODES,
  staleOutcome,
  type StaleAction,
  type StaleOutcome,
} from '@lendshelf/core/features/loans/stale';
import { useLoanPeople } from '@lendshelf/core/features/loans/use-loan-people';
import { updateItemVisibility } from '@lendshelf/core/features/shared/mutations';
import { joinNames, shortName } from '@lendshelf/core/features/shared/people';
import { db, doc, getDoc } from '@lendshelf/core/firebase';
import { useMyProfile } from '@lendshelf/core/hooks/use-auth';
import { useMyLoans } from '@lendshelf/core/hooks/use-loans';
import { api } from '@lendshelf/core/lib/api';
import { formatShortDate } from '@lendshelf/core/lib/dates';
import { errorCode } from '@lendshelf/core/lib/errors';
import { useDismissedStore } from '@lendshelf/core/stores/dismissed';
import { useSessionStore } from '@lendshelf/core/stores/session';
import {
  COLLECTIONS,
  LIMITS,
  type DeclineReason,
  type Loan,
  type WithId,
} from '@lendshelf/core/types/model';
import { CheckCircle2 } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { toast } from 'sonner';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

import { confirmCopy, type ConfirmKind } from './confirm-copy';
import { DueDateDialog } from './due-date-dialog';
import { toastError } from '@/lib/toast';
import { ButtonSpinner, WhatsAppButton } from './whatsapp-button';

export type { ConfirmKind } from './confirm-copy';

type L = WithId<Loan>;

/** Dismissed-store key for the accept dialog's pickup-note prompt ("Don't ask again"). */
const PICKUP_PROMPT_KEY = 'pickupPrompt';
/** "Kabir cancelled this request" explains why a dialog closed, so it stays up longer. */
const STALE_TOAST_MS = 6000;
/** The same stale message within this window is shown once (live check + failed call). */
const STALE_DEDUPE_MS = 10_000;

interface SuccessSheet {
  title: string;
  description: string | null;
  phone: string | null;
  message: string;
  whatsappLabel: string;
  /** WhatsApp as the filled primary (accept, due date) or as an outline secondary. */
  whatsappPrimary: boolean;
  /** More outline WhatsApp hand-offs, e.g. "Tell Kabir on WhatsApp" after lending to Asha. */
  extra?: { key: string; label: string; phone: string; message: string }[];
}

const first = shortName;

export function useLoanSheets() {
  const people = useLoanPeople();
  const { profile: me } = useMyProfile();
  const uid = useSessionStore((st) => st.user?.uid);
  const { incomingRequests, asOwner, asBorrower } = useMyLoans();
  const [confirmState, setConfirmState] = useState<{ kind: ConfirmKind; loan: L } | null>(null);
  /** `others`: the other open requests for the copy when accepting (the server declines them). */
  const [due, setDue] = useState<{ mode: 'accept' | 'change'; loan: L; others: L[] } | null>(null);
  /** "Where can they pick it up?" while my pickup note is empty. */
  const [pickupDraft, setPickupDraft] = useState('');
  const pickupDismissed = useDismissedStore((st) => st.keys.includes(PICKUP_PROMPT_KEY));
  /** One request, or every request for a copy ("Decline all" in the chooser). */
  const [declining, setDeclining] = useState<L[] | null>(null);
  const [success, setSuccess] = useState<SuccessSheet | null>(null);
  /** The loan whose action is running, and which action (the spinner goes on that button). */
  const [busy, setBusy] = useState<{ id: string; kind: ConfirmKind | 'accept' } | null>(null);
  const setBusyId = (id: string | null, kind: ConfirmKind | 'accept' = 'decline') =>
    setBusy(id ? { id, kind } : null);
  /** Loans I'm acting on right now: their live change is mine, not a stale dialog. */
  const [mine, setMine] = useState<ReadonlySet<string>>(() => new Set());
  const markMine = (ids: string[], on: boolean) =>
    setMine((cur) => {
      const next = new Set(cur);
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
      return next;
    });
  const pickupId = useId();

  const closeSheets = () => {
    setConfirmState(null);
    setDue(null);
    setDeclining(null);
  };

  /** The last stale message shown, so the live check and the failed call don't both toast it. */
  const lastStale = useRef<{ key: string; at: number } | null>(null);

  /** "Kabir cancelled this request" (+ "Message Zoya" when it expired), after closing. */
  const showStale = (outcome: StaleOutcome, loan: L) => {
    const key = `${loan.id}:${outcome.text}`;
    const now = Date.now();
    if (lastStale.current?.key === key && now - lastStale.current.at < STALE_DEDUPE_MS) return;
    lastStale.current = { key, at: now };
    const phone = people.phone(loan);
    if (outcome.message && phone) {
      toast.info(outcome.text, {
        duration: Infinity,
        action: {
          label: `Message ${first(people.name(loan))}`,
          onClick: () =>
            void openWhatsApp(phone, requestReplyMessage(people.greetName(loan), loan.title)),
        },
      });
    } else {
      toast.info(outcome.text, { duration: STALE_TOAST_MS });
    }
  };

  /**
   * After a failed call: if the loan changed under the dialog (cancelled, expired, answered),
   * close the dialogs and say what happened. Returns false for other errors.
   */
  const resolveStale = async (e: unknown, loan: L, action: StaleAction): Promise<boolean> => {
    const code = errorCode(e);
    if (!code || !STALE_CODES.includes(code)) return false;
    const fresh = await getDoc(doc(db, COLLECTIONS.loans, loan.id))
      .then((snap) => snap.data() as Loan | undefined)
      .catch(() => undefined);
    const outcome = staleOutcome(action, fresh, {
      role: loan.ownerId === uid ? 'owner' : 'borrower',
      other: people.name(loan),
    });
    if (!outcome) return false;
    closeSheets();
    showStale(outcome, loan);
    return true;
  };

  // Live: the loan behind an open dialog changed elsewhere (Kabir cancelled while I was
  // deciding): close the dialog and say so, before any click.
  const open: { loan: L; action: StaleAction } | null = confirmState
    ? { loan: confirmState.loan, action: confirmState.kind }
    : due
      ? { loan: due.loan, action: due.mode === 'accept' ? 'accept' : 'changeDue' }
      : declining?.length === 1
        ? { loan: declining[0]!, action: 'decline' }
        : null;
  const live = open
    ? ([...asOwner, ...asBorrower].find((l) => l.id === open.loan.id) ?? null)
    : null;
  const liveOutcome =
    open && live && !mine.has(live.id)
      ? staleOutcome(open.action, live, {
          role: live.ownerId === uid ? 'owner' : 'borrower',
          other: people.name(live),
        })
      : null;
  const liveKey = liveOutcome && live ? `${live.id}:${live.status}:${liveOutcome.text}` : null;
  /** The open dialog's loan changed elsewhere: it is shown closed. */
  const staleOpen = !!liveOutcome;
  useEffect(() => {
    if (!liveKey || !liveOutcome || !live) return;
    showStale(liveOutcome, live);
    // Keyed on the change itself; the helpers are stable enough for a one-off.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveKey]);

  /** "Lent to Asha · due 12 Dec" + Tell Asha (primary) + Tell Kabir for each declined one. */
  const acceptedSheet = (
    loan: L,
    date: Date | null,
    others: readonly L[],
    note?: string
  ): SuccessSheet => {
    const name = people.name(loan);
    const declined = others.length
      ? ` ${others.length === 1 ? 'The other request was' : 'The other requests were'} declined.`
      : ' Agree the pick-up on WhatsApp.';
    return {
      title: `Lent to ${name} · ${date ? `due ${formatShortDate(date)}` : 'no due date'}`,
      // The app can't know whether push is on, so no claim that a notification arrived.
      description: `${first(name)} can see it in LendShelf.${declined}`,
      phone: people.phone(loan),
      message: acceptedMessage({
        borrowerName: people.greetName(loan),
        title: loan.title,
        dueDate: date,
        pickupNote: note || me?.pickupNote,
      }),
      whatsappLabel: `Tell ${first(name)} on WhatsApp`,
      whatsappPrimary: true,
      extra: others.flatMap((o) => {
        const phone = people.phone(o);
        if (!phone) return [];
        return [
          {
            key: o.id,
            label: `Tell ${first(people.name(o))} on WhatsApp`,
            phone,
            message: wentElsewhereMessage({
              borrowerName: people.greetName(o),
              title: o.title,
              backAround: date,
            }),
          },
        ];
      }),
    };
  };

  /** Declines each request with the reason, optionally stops lending the copy. */
  const decline = async (loans: L[], reason: DeclineReason | null, stopLending: boolean) => {
    const loan = loans[0]!;
    const ids = loans.map((l) => l.id);
    setBusyId(loan.id, 'decline');
    markMine(ids, true);
    try {
      const results = await Promise.allSettled(
        loans.map((l) =>
          api.respondToRequest({ loanId: l.id, accept: false, ...(reason ? { reason } : {}) })
        )
      );
      const failed = results.flatMap((r, i) =>
        r.status === 'rejected' ? [{ e: r.reason as unknown, l: loans[i]! }] : []
      );
      if (failed.length === loans.length) throw failed[0]!.e;
      const declined = loans.filter((l) => !failed.some((x) => x.l.id === l.id));
      let stopped = false;
      if (stopLending) {
        // "Also stop lending this book". Not lending stays visible, so sharing is unchanged.
        const snap = await getDoc(doc(db, COLLECTIONS.items, loan.itemId));
        const item = snap.data() as
          { visibility?: string; sharedWithContacts?: boolean } | undefined;
        if (item?.visibility === 'lendable') {
          await updateItemVisibility(loan.itemId, 'visible', !!item.sharedWithContacts);
          stopped = true;
        }
      }
      const lead = declined[0]!;
      const names = joinNames(declined.map((l) => first(people.name(l))));
      setSuccess({
        title: 'Declined',
        description: `${names} can see it in LendShelf${stopped ? '. This book is now Not lending' : ''}.`,
        phone: people.phone(lead),
        message: declinedMessage({
          borrowerName: people.greetName(lead),
          title: lead.title,
          reason,
        }),
        whatsappLabel: `Tell ${first(people.name(lead))} on WhatsApp`,
        whatsappPrimary: false,
        extra: declined.slice(1).flatMap((o) => {
          const phone = people.phone(o);
          if (!phone) return [];
          return [
            {
              key: o.id,
              label: `Tell ${first(people.name(o))} on WhatsApp`,
              phone,
              message: declinedMessage({
                borrowerName: people.greetName(o),
                title: o.title,
                reason,
              }),
            },
          ];
        }),
      });
      // Some of several were already gone (cancelled meanwhile): say so too.
      for (const x of failed) {
        if (!(await resolveStale(x.e, x.l, 'decline'))) toastError(x.e);
      }
    } catch (e) {
      markMine(ids, false);
      if (await resolveStale(e, loan, 'decline')) return;
      toastError(e);
      throw e;
    } finally {
      setBusyId(null);
    }
  };

  const perform = async (kind: ConfirmKind, loan: L): Promise<void> => {
    const name = people.name(loan);
    setBusyId(loan.id, kind);
    markMine([loan.id], true);
    try {
      switch (kind) {
        case 'gotItBack':
          await api.confirmReturn({ loanId: loan.id, reason: 'returned' });
          toast.success('Back on your shelf', {
            description: `“${loan.title}” is available again.`,
          });
          break;
        case 'notCollected':
          await api.confirmReturn({ loanId: loan.id, reason: 'notCollected' });
          toast.success('Closed as not collected', {
            description: `“${loan.title}” is available again.`,
          });
          break;
        case 'notBackYet':
          await api.markNotReturned({ loanId: loan.id });
          setSuccess({
            title: 'Marked as not back yet',
            description: `The loan is open again. ${first(name)} can see it in LendShelf.`,
            phone: people.phone(loan),
            message: notBackYetMessage({ borrowerName: people.greetName(loan), title: loan.title }),
            whatsappLabel: `Message ${first(name)} on WhatsApp`,
            whatsappPrimary: false,
          });
          break;
        case 'markReturned':
          await api.markReturned({ loanId: loan.id });
          toast.success(`Thanks! ${first(name)} will confirm`);
          break;
        case 'cancelRequest':
          await api.cancelRequest({ loanId: loan.id });
          toast.success('Request cancelled');
          break;
        case 'decline':
          // `confirm('decline')` opens the decline dialog with reasons; this is a plain fallback.
          await api.respondToRequest({ loanId: loan.id, accept: false });
          toast.success('Declined');
          break;
      }
    } catch (e) {
      markMine([loan.id], false);
      if (await resolveStale(e, loan, kind)) return;
      toastError(e, undefined, { retry: () => void perform(kind, loan) });
    } finally {
      setBusyId(null);
    }
  };

  /** `date` null: lend with no due date, or remove it. */
  const confirmDue = async (date: Date | null) => {
    if (!due) return;
    const { loan, mode, others } = due;
    const name = people.name(loan);
    markMine([loan.id], true);
    try {
      if (mode === 'accept') {
        // Save a pickup note typed in the dialog first, so the WhatsApp text can include it.
        const note = pickupDraft.trim();
        if (note && me?.name && !me.pickupNote?.trim()) {
          await api.completeProfile({ name: me.name, pickupNote: note }).catch(() => undefined);
        }
        await api.respondToRequest({ loanId: loan.id, accept: true, ...dueDateFields(date) });
        setSuccess(acceptedSheet(loan, date, others, note));
      } else {
        await api.updateDueDate({ loanId: loan.id, ...dueDateFields(date) });
        setSuccess({
          title: date
            ? `Due date ${loan.dueDate ? 'moved' : 'set'} to ${formatShortDate(date)}`
            : 'Due date removed',
          description: date
            ? `“${loan.title}” is now due back ${formatShortDate(date)}.`
            : `No due date for “${loan.title}”. ${NO_DUE_DATE_HINT}.`,
          phone: people.phone(loan),
          message: dueChangedMessage({
            borrowerName: people.greetName(loan),
            title: loan.title,
            dueDate: date,
            previousDue: loan.dueDate,
          }),
          whatsappLabel: `Tell ${first(name)} on WhatsApp`,
          whatsappPrimary: true,
        });
      }
    } catch (e) {
      const code = errorCode(e);
      if (mode === 'accept' && code === 'failed-precondition') {
        // A retry after a lost response: the first accept may have gone through. If this loan
        // is now active, the copy is out because of this very loan: show the success dialog.
        const fresh = await getDoc(doc(db, COLLECTIONS.loans, loan.id)).catch(() => null);
        const data = fresh?.data() as Loan | undefined;
        if (acceptAlreadyDone(data)) {
          setSuccess(acceptedSheet(loan, data ? (data.dueDate?.toDate() ?? null) : date, others));
          return;
        }
      }
      markMine([loan.id], false);
      if (await resolveStale(e, loan, mode === 'accept' ? 'accept' : 'changeDue')) return;
      toastError(e);
      // An expired or already-handled request can't be retried: close the dialog.
      if (code !== 'failed-precondition' && code !== 'not-found') throw e;
    }
  };

  const c = confirmState
    ? confirmCopy(confirmState.kind, confirmState.loan, people.name(confirmState.loan))
    : null;

  const element = (
    <>
      <AlertDialog
        open={!!confirmState && !staleOpen}
        onOpenChange={(o) => {
          if (!o) setConfirmState(null);
        }}
      >
        {confirmState && c ? (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{c.title}</AlertDialogTitle>
              {c.description ? (
                <AlertDialogDescription>{c.description}</AlertDialogDescription>
              ) : null}
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{c.cancel}</AlertDialogCancel>
              <AlertDialogAction
                destructive={c.destructive}
                onClick={() => void perform(confirmState.kind, confirmState.loan)}
              >
                {c.confirm}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        ) : null}
      </AlertDialog>

      <DueDateDialog
        key={due ? `${due.loan.id}-${due.mode}` : 'closed'}
        open={!!due && !staleOpen}
        onOpenChange={(o) => !o && setDue(null)}
        mode={due?.mode ?? 'accept'}
        title={
          due?.mode === 'change'
            ? due.loan.dueDate
              ? 'Change due date'
              : 'Set a due date'
            : `Lend to ${due ? people.name(due.loan) : ''}`
        }
        description={due ? `When should “${due.loan.title}” come back?` : undefined}
        warning={
          due?.mode === 'accept'
            ? (acceptDeclinesWarning(due.others.map((o) => people.name(o))) ?? undefined)
            : undefined
        }
        currentDue={due?.loan.dueDate ?? null}
        confirmLabel={
          due?.mode === 'change'
            ? 'Save due date'
            : `Lend to ${due ? first(people.name(due.loan)) : ''}`
        }
        removeLabel="Remove due date"
        onConfirm={confirmDue}
      >
        {due?.mode === 'accept' && !me?.pickupNote?.trim() && !pickupDismissed ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={pickupId}>Where can they pick it up?</Label>
            <Input
              id={pickupId}
              value={pickupDraft}
              onChange={(e) => setPickupDraft(e.target.value)}
              placeholder="e.g. Koramangala, weekends"
              maxLength={LIMITS.pickupNote}
            />
            <Button
              variant="link"
              size="sm"
              className="self-start px-0 text-muted-foreground"
              onClick={() => useDismissedStore.getState().dismiss(PICKUP_PROMPT_KEY)}
            >
              Don’t ask again
            </Button>
          </div>
        ) : null}
      </DueDateDialog>

      <DeclineDialog
        key={`decline-${declining?.map((l) => l.id).join(',') ?? 'closed'}`}
        loans={staleOpen ? null : declining}
        names={declining?.map((l) => people.name(l)) ?? []}
        onClose={() => setDeclining(null)}
        onDecline={decline}
      />

      <Dialog open={!!success} onOpenChange={(o) => !o && setSuccess(null)}>
        {success ? (
          <DialogContent className="max-w-sm">
            <DialogHeader className="items-center pr-0 text-center">
              <span className="flex size-12 items-center justify-center rounded-full bg-emerald-500/15">
                <CheckCircle2
                  className="size-6 text-emerald-600 dark:text-emerald-400"
                  aria-hidden
                />
              </span>
              <DialogTitle className="text-center">{success.title}</DialogTitle>
              {success.description ? (
                <DialogDescription className="text-center">{success.description}</DialogDescription>
              ) : null}
            </DialogHeader>
            <DialogFooter className="flex-col gap-2 sm:flex-col sm:justify-stretch">
              {success.phone ? (
                <WhatsAppButton
                  size="lg"
                  label={success.whatsappLabel}
                  variant={success.whatsappPrimary ? 'primary' : 'outline'}
                  onClick={() => {
                    const { phone, message, extra } = success;
                    // Keep the dialog open while others still need telling.
                    if (!extra?.length) setSuccess(null);
                    if (phone) void openWhatsApp(phone, message);
                  }}
                />
              ) : null}
              {success.extra?.map((x) => (
                <WhatsAppButton
                  key={x.key}
                  size="lg"
                  label={x.label}
                  variant="outline"
                  onClick={() => void openWhatsApp(x.phone, x.message)}
                />
              ))}
              <Button
                size="lg"
                variant={success.phone && success.whatsappPrimary ? 'outline' : 'default'}
                onClick={() => setSuccess(null)}
              >
                Done
              </Button>
            </DialogFooter>
          </DialogContent>
        ) : null}
      </Dialog>
    </>
  );

  return {
    /** Loan id whose action is running (disable its buttons). */
    busyId: busy?.id ?? null,
    /** Which action is running on `busyId` (only its button shows the spinner). */
    busyKind: busy?.kind ?? null,
    /** Opens the confirm dialog for `kind` ('decline' opens the dialog with reasons). */
    confirm: (kind: ConfirmKind, loan: L) =>
      kind === 'decline' ? setDeclining([loan]) : setConfirmState({ kind, loan }),
    /** "Decline all" from the request chooser: one dialog, one reason for everyone. */
    declineAll: (loans: L[]) => {
      if (loans.length) setDeclining(loans);
    },
    /** Got it back without asking: only on the says-returned card (both sides agree). */
    gotItBackNow: (loan: L) => void perform('gotItBack', loan),
    /** Accept a request: the due-date dialog is the confirm. */
    accept: (loan: L) =>
      setDue({ mode: 'accept', loan, others: otherRequestsForCopy(loan, incomingRequests) }),
    changeDue: (loan: L) => setDue({ mode: 'change', loan, others: [] }),
    element: confirmState || due || declining || success ? element : null,
  };
}

export type LoanSheets = ReturnType<typeof useLoanSheets>;

/**
 * Decline dialog: optional reason; "Not lending this one" adds "Also stop lending this book".
 * Remount (via `key`) to reset it.
 */
function DeclineDialog({
  loans,
  names,
  onClose,
  onDecline,
}: {
  /** One request, or all requests for a copy ("Decline all"). */
  loans: L[] | null;
  names: string[];
  onClose(): void;
  /** Resolve to close; throw to keep the dialog open. */
  onDecline(loans: L[], reason: DeclineReason | null, stopLending: boolean): Promise<void>;
}) {
  const [reason, setReason] = useState<DeclineReason | null>(null);
  const [stopLending, setStopLending] = useState(false);
  const [busy, setBusy] = useState(false);
  const stopId = useId();
  const loan = loans?.[0] ?? null;
  const many = (loans?.length ?? 0) > 1;
  const person = joinNames(names.map((n) => first(n)));

  const submit = async () => {
    if (!loans?.length) return;
    setBusy(true);
    try {
      await onDecline(loans, reason, reason === 'notLending' && stopLending);
      onClose();
    } catch {
      // The error toast is already shown; keep the dialog open to retry.
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={!!loan} onOpenChange={(o) => !o && !busy && onClose()}>
      {loan && loans ? (
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {many ? `Decline all ${loans.length} requests?` : `Decline ${person}’s request?`}
            </DialogTitle>
            <DialogDescription>
              {`${person} ${many ? 'are' : 'is'} told in LendShelf that you can’t lend “${loan.title}”. Add a reason if you like.`}
            </DialogDescription>
          </DialogHeader>
          <ToggleGroup
            type="single"
            aria-label="Reason"
            value={reason ?? ''}
            onValueChange={(v) => setReason((v || null) as DeclineReason | null)}
            disabled={busy}
            className="flex w-full flex-col items-stretch gap-2 bg-transparent p-0"
          >
            {DECLINE_REASONS.map((r) => (
              <ToggleGroupItem
                key={r.value}
                value={r.value}
                className="h-11 justify-start border px-3.5 text-foreground data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
              >
                {r.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {reason === 'notLending' ? (
            <div className="flex items-center gap-3">
              <Switch
                id={stopId}
                checked={stopLending}
                onCheckedChange={setStopLending}
                disabled={busy}
              />
              <Label htmlFor={stopId} className="font-normal">
                Also stop lending this book
              </Label>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => void submit()} disabled={busy}>
              {busy ? <ButtonSpinner /> : null}
              {busy ? 'Declining…' : 'Decline'}
            </Button>
          </DialogFooter>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
