/**
 * Copy page for my own copy: status and loan actions (Lend, Open loan, Got it back), sharing
 * (visibility, collection), edition and delete. Matches the Expo app's OwnerPanel.
 */
import type { OwnerCopyState } from '@lendshelf/core/features/copy/copy-actions';
import { editionRows } from '@lendshelf/core/features/copy/edition';
import { VISIBILITY_COPY } from '@lendshelf/core/features/copy/visibility-copy';
import { inPickupWindow } from '@lendshelf/core/features/loans/needs-you';
import { useLoanPeople } from '@lendshelf/core/features/loans/use-loan-people';
import {
  deleteItem,
  moveItemToShelf,
  updateItemVisibility,
} from '@lendshelf/core/features/shared/mutations';
import { capitalize, shortName } from '@lendshelf/core/features/shared/people';
import { declinePendingRequests } from '@lendshelf/core/features/shelves/actions';
import {
  hideSheet,
  moveToPrivateSheet,
  notLendingSheet,
  pendingRequestsEffect,
  requestsOnItems,
  type SheetCopy,
} from '@lendshelf/core/features/shelves/pending-requests';
import { useLoan, useMyLoans } from '@lendshelf/core/hooks/use-loans';
import { useMyShelves } from '@lendshelf/core/hooks/use-shelves';
import { api } from '@lendshelf/core/lib/api';
import { backLabel } from '@lendshelf/core/lib/dates';
import {
  isSharedWithContacts,
  type Item,
  type Loan,
  type Shelf,
  type Visibility,
  type WithId,
} from '@lendshelf/core/types/model';
import {
  ArrowRight,
  Barcode,
  BookCheck,
  BookOpen,
  Clock,
  Eye,
  EyeOff,
  HandHelping,
  Inbox,
  Languages,
  Lock,
  PackageCheck,
  PenLine,
  Send,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { useId, useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { Section } from '@/components/section';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@lendshelf/core/lib/utils';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { toast, toastError } from '@/lib/toast';
import { PendingRequestsDialog } from '@/features/shelves/pending-requests-dialog';

import { ConfirmButton } from './confirm-button';
import { EditEditionDialog } from './edit-edition-dialog';
import { StatusHero } from './status-hero';

/** What a visibility change says when it applies (E9: "apply instantly with a toast"). */
const VISIBILITY_TOAST: Record<Visibility, string> = {
  lendable: 'Lendable · people can ask to borrow it',
  visible: 'Not lending · people can see it but can’t ask',
  hidden: 'Hidden · only you can see it',
};

const VISIBILITY: { value: Visibility; label: string; icon: LucideIcon; help: string }[] = [
  { value: 'lendable', icon: HandHelping, ...VISIBILITY_COPY.lendable },
  { value: 'visible', icon: Eye, ...VISIBILITY_COPY.visible },
  { value: 'hidden', icon: EyeOff, ...VISIBILITY_COPY.hidden },
];

type PendingChange =
  | { kind: 'visibility'; to: Visibility; copy: SheetCopy }
  | { kind: 'shelf'; to: WithId<Shelf>; copy: SheetCopy };

const loanPath = (loanId: string) => `/loan/${encodeURIComponent(loanId)}`;

/** Status and loan actions for my copy (the right-hand card). */
export function OwnerStatusCard({ item, state }: { item: WithId<Item>; state: OwnerCopyState }) {
  const { incomingRequests } = useMyLoans();
  const { loan } = useLoan(state.returnLoanId);
  const requests = requestsOnItems(incomingRequests, [item.id]);
  const people = useLoanPeople(loan ? [loan, ...requests] : requests);
  const lent = item.loanState === 'lent';

  // F6: the owner's own view says "Out · back 12 Dec"; the pick-up window and "says returned"
  // are said in words (D4 Copy page, owner).
  const borrower = loan ? people.name(loan) : null;
  const statusTitle = lent
    ? capitalize(`out · ${backLabel(item.dueDate)}`.replace('out · lent out', 'out'))
    : item.visibility === 'hidden' || !item.sharedWithContacts
      ? 'On your shelf (private)'
      : item.visibility === 'visible'
        ? 'On your shelf (not lending)'
        : 'On your shelf';
  let statusDetail: string | null = null;
  if (lent && loan && borrower) {
    if (loan.status === 'returnPending') statusDetail = `${borrower} says it’s back`;
    else if (inPickupWindow(loan)) statusDetail = `Waiting for ${borrower} to pick up`;
    else statusDetail = `With ${borrower}`;
  } else if (!lent && item.sharedWithContacts && item.visibility === 'lendable') {
    statusDetail = 'People who have your number saved can ask to borrow it';
  }

  return (
    <Card className="gap-4 p-4">
      <StatusHero
        icon={lent ? Clock : BookCheck}
        tone={lent ? 'info' : 'success'}
        title={statusTitle}
        detail={statusDetail}
      />

      {requests.length ? (
        <Button variant="secondary" asChild>
          <Link to={requests.length === 1 ? loanPath(requests[0]!.id) : '/loans'}>
            <Inbox aria-hidden />
            {requests.length === 1
              ? `${people.name(requests[0]!)} wants to borrow it`
              : `${requests.length} people want it · Review requests`}
          </Link>
        </Button>
      ) : null}

      <div className="flex flex-col gap-2">
        {state.canLend ? (
          <Button size="lg" asChild>
            <Link to={`/lend/${encodeURIComponent(item.id)}`}>
              <Send aria-hidden />
              Lend this book
            </Link>
          </Button>
        ) : null}
        {state.returnLoanId ? (
          <>
            <Button size="lg" asChild>
              <Link to={loanPath(state.returnLoanId)}>
                <ArrowRight aria-hidden />
                Open loan
              </Link>
            </Button>
            {loan ? <GotItBackButton loan={loan} name={people.name(loan)} /> : null}
          </>
        ) : null}
      </div>
    </Card>
  );
}

/** "Got it back": confirm, then close the loan (the Expo loan sheets' `gotItBack`). */
function GotItBackButton({ loan, name }: { loan: WithId<Loan>; name: string }) {
  const [busy, setBusy] = useState(false);
  const first = shortName(name);
  const confirm = async () => {
    setBusy(true);
    try {
      await api.confirmReturn({ loanId: loan.id, reason: 'returned' });
      toast.success('Back on your shelf', { description: `“${loan.title}” is available again.` });
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <ConfirmButton
      label="Got it back"
      icon={PackageCheck}
      variant="outline"
      size="lg"
      busy={busy}
      title={`Got “${loan.title}” back from ${first}?`}
      description={
        // A borrower who isn't on LendShelf can't say they returned it (QA friction).
        loan.status === 'returnPending' || loan.borrowerUid === null
          ? 'It goes back on your shelf and the loan closes.'
          : `${first} hasn’t said they returned it. It goes back on your shelf and the loan closes.`
      }
      confirmLabel="Yes, it’s back"
      cancelLabel="Cancel"
      onConfirm={() => void confirm()}
    />
  );
}

/** Visibility and collection, with the named confirm when pending requests are affected. */
export function SharingCard({ item }: { item: WithId<Item> }) {
  const id = useId();
  const { shelves } = useMyShelves();
  const { incomingRequests } = useMyLoans();
  const requests = requestsOnItems(incomingRequests, [item.id]);
  const people = useLoanPeople(requests);
  const [busy, setBusy] = useState<'visibility' | 'shelf' | null>(null);
  const [pending, setPending] = useState<PendingChange | null>(null);
  const requesterNames = requests.map((l) => people.name(l));

  const shelf = shelves.find((s) => s.id === item.shelfId) ?? null;
  const visibilityHelp = VISIBILITY.find((v) => v.value === item.visibility)?.help;

  /** Declines the copy's pending requests (`notLending`), then applies the change (E9). */
  const declineThen = async (apply: () => Promise<void>) => {
    try {
      await declinePendingRequests(requests.map((l) => l.id));
    } catch (e) {
      // Nothing changed: the copy stays as it was, so nobody sees "Copy not found".
      toastError(e);
      throw e;
    }
    await apply();
  };

  /** Throws (after a toast) so a confirm stays open to retry. */
  const applyVisibility = async (v: Visibility) => {
    if (!shelf) return;
    setBusy('visibility');
    try {
      await updateItemVisibility(item.id, v, shelf.isPublic);
      toast.success(VISIBILITY_TOAST[v]);
    } catch (e) {
      toastError(e);
      throw e;
    } finally {
      setBusy(null);
    }
  };

  const applyShelf = async (target: WithId<Shelf>) => {
    setBusy('shelf');
    try {
      await moveItemToShelf(item.id, target, item.visibility);
      toast.success(`Moved to ${target.name}`);
    } catch (e) {
      toastError(e);
      throw e;
    } finally {
      setBusy(null);
    }
  };

  const changeVisibility = (v: Visibility) => {
    if (!shelf || v === item.visibility) return;
    const effect = pendingRequestsEffect(
      { visibility: item.visibility, shared: item.sharedWithContacts },
      { visibility: v, shared: isSharedWithContacts(shelf.isPublic, v) },
      requests.length
    );
    if (effect === 'decline') {
      setPending({ kind: 'visibility', to: v, copy: hideSheet(item.title, requesterNames) });
    } else if (effect === 'ask') {
      setPending({ kind: 'visibility', to: v, copy: notLendingSheet(requesterNames) });
    } else {
      void applyVisibility(v).catch(() => undefined);
    }
  };

  const changeShelf = (shelfId: string) => {
    const target = shelves.find((s) => s.id === shelfId);
    if (!target || target.id === item.shelfId) return;
    const effect = pendingRequestsEffect(
      { visibility: item.visibility, shared: item.sharedWithContacts },
      {
        visibility: item.visibility,
        shared: isSharedWithContacts(target.isPublic, item.visibility),
      },
      requests.length
    );
    if (effect === 'decline') {
      setPending({
        kind: 'shelf',
        to: target,
        copy: moveToPrivateSheet(item.title, target.name, requesterNames),
      });
    } else {
      void applyShelf(target).catch(() => undefined);
    }
  };

  const applyPending = (p: PendingChange) =>
    p.kind === 'visibility' ? applyVisibility(p.to) : applyShelf(p.to);

  return (
    <Section title="Sharing">
      <Card className="gap-5 p-4">
        <div className="flex flex-col gap-2">
          <p id={`${id}-visibility`} className="text-sm font-medium">
            Who can see it
          </p>
          <ToggleGroup
            type="single"
            value={item.visibility}
            onValueChange={(v) => v && changeVisibility(v as Visibility)}
            disabled={!shelf || busy === 'visibility'}
            aria-labelledby={`${id}-visibility`}
            aria-describedby={`${id}-visibility-help`}
            className="flex w-full flex-wrap"
          >
            {VISIBILITY.map((o) => (
              <ToggleGroupItem key={o.value} value={o.value} className="flex-1">
                <o.icon aria-hidden className="size-3.5" />
                {o.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <p id={`${id}-visibility-help`} className="text-xs text-muted-foreground">
            {visibilityHelp}
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-collection`} className="text-sm font-medium">
            Collection
          </label>
          <Select
            value={shelf?.id ?? ''}
            onValueChange={changeShelf}
            disabled={!shelves.length || busy === 'shelf'}
          >
            <SelectTrigger
              id={`${id}-collection`}
              aria-describedby={shelf && !shelf.isPublic ? `${id}-private` : undefined}
            >
              <SelectValue placeholder="Choose a collection" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {shelves.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.isPublic ? s.name : `${s.name} (private)`}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          {shelf && !shelf.isPublic ? (
            <p
              id={`${id}-private`}
              className="flex items-center gap-1.5 text-xs text-muted-foreground"
            >
              <Lock aria-hidden className="size-3 shrink-0" />
              {shelf.name} is private, so only you can see this copy.
            </p>
          ) : null}
        </div>
      </Card>

      <PendingRequestsDialog
        copy={pending?.copy ?? null}
        onClose={() => setPending(null)}
        onConfirm={() => declineThen(() => applyPending(pending!))}
        onKeep={() => applyPending(pending!)}
      />
    </Section>
  );
}

const EDITION_ICONS = { format: BookOpen, language: Languages, isbn: Barcode } as const;

/** Owner: format, language and ISBN, with Edit (UX-FLOWS D4 Copy page, owner). */
export function EditionCard({ item }: { item: WithId<Item> }) {
  const [editing, setEditing] = useState(false);
  const rows = editionRows(item, 'owner');
  return (
    <Section
      title="Edition"
      action={
        <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
          <PenLine aria-hidden />
          Edit
          <span className="sr-only"> edition details</span>
        </Button>
      }
    >
      <Card className="gap-0 px-4 py-1">
        <dl>
          {rows.map((row, i) => {
            const Icon = EDITION_ICONS[row.key];
            return (
              <div
                key={row.key}
                className={cn('flex items-center gap-3 py-3', i > 0 && 'border-t')}
              >
                <dt className="flex flex-1 items-center gap-3 text-sm text-muted-foreground">
                  <Icon aria-hidden className="size-4 shrink-0" />
                  {row.label}
                </dt>
                <dd className="text-sm font-medium">{row.value}</dd>
              </div>
            );
          })}
        </dl>
      </Card>
      <EditEditionDialog
        key={editing ? 'open' : 'closed'}
        item={item}
        open={editing}
        onOpenChange={setEditing}
      />
    </Section>
  );
}

/** Delete with a confirm; disabled while the copy is lent. */
export function DeleteCopySection({ item, state }: { item: WithId<Item>; state: OwnerCopyState }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    try {
      await deleteItem(item.id);
      toast.success('Book deleted');
      if (window.history.state?.idx > 0) void navigate(-1);
      else void navigate('/my-books', { replace: true });
    } catch (e) {
      toastError(e);
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <ConfirmButton
        label={busy ? 'Deleting…' : 'Delete this book'}
        icon={Trash2}
        variant="ghost"
        className="text-destructive hover:text-destructive"
        busy={busy}
        disabled={!state.canDelete}
        title="Delete this book?"
        description={`“${item.title}” will be removed from your shelves. Its loan history and reviews of the book stay.`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        destructive
        onConfirm={() => void remove()}
      />
      {state.deleteBlockedReason ? (
        <p className="text-center text-xs text-muted-foreground">{state.deleteBlockedReason}</p>
      ) : null}
    </div>
  );
}
