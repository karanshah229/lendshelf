/**
 * Copy page for someone else's copy: status, Ask to borrow, Notify me when it's back, Message on
 * WhatsApp, cancel my request; and the fallback for a copy I have that I can't read any more.
 * Matches the Expo app's ViewerPanel.
 */
import type { ViewerCopyState } from '@lendshelf/core/features/copy/copy-actions';
import type { AskTarget } from '@lendshelf/core/features/copy/ask-target';
import { requestFollowUpMessage } from '@lendshelf/core/features/loans/messages';
import { inPickupWindow } from '@lendshelf/core/features/loans/needs-you';
import { setWatchingBack } from '@lendshelf/core/features/shared/mutations';
import { capitalize, shortName } from '@lendshelf/core/features/shared/people';
import { openWhatsApp } from '@lendshelf/core/features/shared/whatsapp-open';
import { useProfile } from '@lendshelf/core/hooks/use-auth';
import { useLoan } from '@lendshelf/core/hooks/use-loans';
import { api } from '@lendshelf/core/lib/api';
import { backLabel, dueLabel } from '@lendshelf/core/lib/dates';
import { aboutBookMessage, returnMessage } from '@lendshelf/core/lib/whatsapp';
import type { Item, Loan, WithId } from '@lendshelf/core/types/model';
import {
  ArrowRight,
  BellOff,
  BellRing,
  BookLock,
  Clock,
  HandHelping,
  MessageCircle,
  PackageCheck,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { BookCover } from '@/components/book-cover';
import { ListRow } from '@/components/list-row';
import { PersonAvatar } from '@/components/person-avatar';
import { Section } from '@/components/section';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { AskDialog } from '@/features/copy/ask-dialog';
import { toast, toastError } from '@/lib/toast';

import { ConfirmButton } from './confirm-button';
import { StatusHero } from './status-hero';

const loanPath = (loanId: string) => `/loan/${encodeURIComponent(loanId)}`;

/** The status and what I can do about someone else's copy (the right-hand card). */
export function ViewerPanel({
  item,
  state,
  uid,
  ownerName,
  ownerPhone,
}: {
  item: WithId<Item>;
  state: ViewerCopyState;
  uid: string;
  ownerName: string;
  ownerPhone: string | null;
}) {
  const { profile } = useProfile(item.ownerId);
  const { loan: myBorrowLoan } = useLoan(state.myBorrow?.id);
  const [askTarget, setAskTarget] = useState<AskTarget | null>(null);
  const [busy, setBusy] = useState<'watch' | 'cancel' | null>(null);
  const first = shortName(ownerName);

  const toggleWatch = async () => {
    setBusy('watch');
    try {
      await setWatchingBack(uid, item, !state.watchingBack);
      toast.success(
        state.watchingBack ? 'You won’t be notified' : 'We’ll let you know when it’s back'
      );
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(null);
    }
  };

  const cancelRequest = async () => {
    if (!state.myRequest) return;
    setBusy('cancel');
    try {
      await api.cancelRequest({ loanId: state.myRequest.id });
      toast.success('Request cancelled');
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(null);
    }
  };

  const message = () =>
    ownerPhone &&
    void openWhatsApp(
      ownerPhone,
      aboutBookMessage({ ownerName: profile?.name, title: item.title })
    );
  const messageAgain = () =>
    ownerPhone && void openWhatsApp(ownerPhone, requestFollowUpMessage(profile?.name, item.title));

  return (
    <div className="flex flex-col gap-6">
      <Card className="gap-4 p-4">
        <ViewerHero
          state={state}
          ownerName={ownerName}
          myBorrowLoan={myBorrowLoan}
          pickupNote={profile?.pickupNote ?? null}
        />
        <div className="flex flex-col gap-2">
          {state.canAsk ? (
            <Button
              size="lg"
              onClick={() =>
                setAskTarget({
                  itemId: item.id,
                  title: item.title,
                  coverUrl: item.coverUrl,
                  ownerName,
                  ownerId: item.ownerId,
                  workId: item.workId,
                })
              }
            >
              <HandHelping aria-hidden />
              Ask to borrow
            </Button>
          ) : null}
          {state.myBorrow ? (
            <Button size="lg" asChild>
              <Link to={loanPath(state.myBorrow.id)}>
                <ArrowRight aria-hidden />
                Open loan
              </Link>
            </Button>
          ) : null}
          {state.myRequest && ownerPhone ? (
            <Button variant="outline" onClick={messageAgain}>
              <MessageCircle aria-hidden />
              Message {first} again
            </Button>
          ) : null}
          {state.myRequest ? (
            <div className="flex gap-2">
              <Button variant="ghost" className="flex-1" asChild>
                <Link to={loanPath(state.myRequest.id)}>Open request</Link>
              </Button>
              <ConfirmButton
                label={busy === 'cancel' ? 'Cancelling…' : 'Cancel request'}
                variant="ghost"
                className="flex-1"
                busy={busy === 'cancel'}
                title="Cancel your request?"
                description={`${ownerName} won’t see your request for “${item.title}” any more.`}
                confirmLabel="Cancel request"
                destructive
                onConfirm={() => void cancelRequest()}
              />
            </div>
          ) : null}
          {state.canNotifyBack ? (
            <Button
              variant={state.watchingBack ? 'secondary' : 'outline'}
              onClick={() => void toggleWatch()}
              disabled={busy === 'watch'}
            >
              {state.watchingBack ? <BellOff aria-hidden /> : <BellRing aria-hidden />}
              {state.watchingBack ? 'Stop notifying me' : 'Notify me when it’s back'}
            </Button>
          ) : null}
          {state.canMessage && !state.myRequest && !state.myBorrow ? (
            <Button variant="outline" onClick={message}>
              <MessageCircle aria-hidden />
              Message {first} on WhatsApp
            </Button>
          ) : null}
        </div>
      </Card>

      <Section title="Owner">
        <Card className="gap-0 p-1">
          <ListRow
            to={`/person/${encodeURIComponent(item.ownerId)}`}
            leading={<PersonAvatar name={ownerName} />}
            title={ownerName}
            subtitle={
              profile?.pickupNote ? `Pickup: ${profile.pickupNote}` : 'See their other books'
            }
          />
        </Card>
      </Section>

      <AskDialog target={askTarget} onOpenChange={(open) => !open && setAskTarget(null)} />
    </div>
  );
}

function ViewerHero({
  state,
  ownerName,
  myBorrowLoan,
  pickupNote,
}: {
  state: ViewerCopyState;
  ownerName: string;
  myBorrowLoan: WithId<Loan> | null;
  pickupNote: string | null;
}) {
  if (state.myBorrow) {
    // F6 / E4: "Pick up from Ravi" for 48 h after the accept, then "With you · due 12 Dec".
    const pickup = myBorrowLoan ? inPickupWindow(myBorrowLoan) : false;
    const returning = state.myBorrow.status === 'returnPending';
    let title = 'With you';
    let detail: string | null = myBorrowLoan?.dueDate
      ? capitalize(dueLabel(myBorrowLoan.dueDate))
      : null;
    if (returning) {
      title = `Waiting for ${ownerName} to confirm`;
      detail = 'You said you returned it';
    } else if (pickup) {
      title = `Pick up from ${ownerName}`;
      detail = pickupNote
        ? `${ownerName} said yes · pickup: ${pickupNote}`
        : `${ownerName} said yes`;
    }
    return <StatusHero icon={HandHelping} tone="info" title={title} detail={detail} />;
  }
  if (state.myRequest) {
    return (
      <StatusHero
        icon={Clock}
        tone="warning"
        title="Request sent"
        detail={`${ownerName} can answer in LendShelf`}
      />
    );
  }
  if (state.status.kind === 'available') {
    return (
      <StatusHero
        icon={HandHelping}
        tone="success"
        title="Available to borrow"
        detail={`${ownerName} is happy to lend this one`}
      />
    );
  }
  if (state.status.kind === 'lent') {
    const label = backLabel(state.status.dueDate);
    return (
      <StatusHero
        icon={Clock}
        tone="muted"
        title="Lent"
        detail={label === 'lent out' ? null : capitalize(label)}
      />
    );
  }
  return (
    <StatusHero
      icon={BookLock}
      tone="muted"
      title="Not lending"
      detail={`${ownerName} has it but isn’t lending it right now`}
    />
  );
}

/**
 * A book I have right now whose copy I can't read any more (the owner hid it, moved it to a
 * private collection, I don't have them saved, or it was removed). Built from the loan's
 * title, cover and owner name, with the borrower actions.
 */
export function BorrowedLoanFallback({
  loan,
  ownerName,
  ownerPhone,
}: {
  loan: WithId<Loan>;
  ownerName: string;
  ownerPhone: string | null;
}) {
  const [busy, setBusy] = useState(false);
  const pending = loan.status === 'returnPending';
  const first = shortName(ownerName);

  const markReturned = async () => {
    setBusy(true);
    try {
      await api.markReturned({ loanId: loan.id });
      toast.success(`Thanks! ${first} will confirm`);
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };

  const message = () =>
    ownerPhone &&
    void openWhatsApp(ownerPhone, returnMessage({ ownerName: loan.ownerName, title: loan.title }));

  let heroTitle = 'With you';
  if (pending) heroTitle = `Waiting for ${ownerName} to confirm`;
  else if (inPickupWindow(loan)) heroTitle = `Pick up from ${ownerName}`;

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] md:items-start md:gap-10">
      <div className="flex gap-4">
        <BookCover uri={loan.coverUrl} title={loan.title} size="md" />
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
          <h2 className="line-clamp-3 text-xl font-bold leading-6 tracking-tight">{loan.title}</h2>
          <p className="text-sm text-muted-foreground">Borrowed from {ownerName}</p>
        </div>
      </div>

      <Card className="gap-4 p-4">
        <StatusHero
          icon={HandHelping}
          tone="info"
          title={heroTitle}
          detail={
            pending
              ? `Waiting for ${ownerName} to confirm the return`
              : loan.dueDate
                ? capitalize(dueLabel(loan.dueDate))
                : null
          }
        />
        <div className="flex flex-col gap-2">
          {pending ? null : (
            <ConfirmButton
              label="I’ve returned it"
              icon={PackageCheck}
              variant="default"
              size="lg"
              busy={busy}
              title="Returned it?"
              description={`${ownerName} will be asked to confirm they have “${loan.title}” back.`}
              confirmLabel="Yes, I’ve returned it"
              onConfirm={() => void markReturned()}
            />
          )}
          {ownerPhone ? (
            <Button variant="outline" onClick={message}>
              <MessageCircle aria-hidden />
              Message {first}
            </Button>
          ) : null}
          <Button variant="ghost" asChild>
            <Link to={loanPath(loan.id)}>Open loan</Link>
          </Button>
        </div>
      </Card>
    </div>
  );
}
