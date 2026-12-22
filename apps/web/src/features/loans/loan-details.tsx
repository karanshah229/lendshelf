/**
 * The Loan page's content: the book, the state banner with every action for my role, the other
 * person, the due date, the note, "How was it?" and the timeline. Two columns on wide screens:
 * details on the left, the banner and its actions on the right.
 */
import { canOpenCopy } from '@lendshelf/core/features/loans/buckets';
import { NO_DUE_DATE_HINT, relativeDueHint } from '@lendshelf/core/features/loans/due-dates';
import {
  actionLabel,
  loanTimeline,
  loanView,
  WHATSAPP_ACTIONS,
  type BannerTone,
  type LoanAction,
  type LoanView,
} from '@lendshelf/core/features/loans/loan-view';
import {
  loanChatMessage,
  moreTimeMessage,
  notBackYetReplyMessage,
  notPickingUpMessage,
  nudgeLoanMessage,
  openWhatsApp,
  pickupBorrowerMessage,
  pickupOwnerMessage,
  requestFollowUpMessage,
  requestReplyMessage,
} from '@lendshelf/core/features/loans/messages';
import { backAroundFor } from '@lendshelf/core/features/loans/requests';
import { useLoanPeople } from '@lendshelf/core/features/loans/use-loan-people';
import { useNow } from '@lendshelf/core/features/loans/use-needs-you';
import { setWatchingBack, setWishlisted } from '@lendshelf/core/features/shared/mutations';
import { shortName } from '@lendshelf/core/features/shared/people';
import { useMyProfile } from '@lendshelf/core/hooks/use-auth';
import { useDocData } from '@lendshelf/core/hooks/use-firestore';
import { useItem } from '@lendshelf/core/hooks/use-items';
import { useLinkMap } from '@lendshelf/core/hooks/use-links';
import { useMyLoans } from '@lendshelf/core/hooks/use-loans';
import { useWatches } from '@lendshelf/core/hooks/use-watches';
import { dueLabel, formatLongDate, formatShortDate, isOverdue } from '@lendshelf/core/lib/dates';
import { cn } from '@lendshelf/core/lib/utils';
import { useSessionStore } from '@lendshelf/core/stores/session';
import {
  COLLECTIONS,
  reviewId,
  type Loan,
  type Review,
  type WithId,
} from '@lendshelf/core/types/model';
import {
  CalendarClock,
  CalendarDays,
  Check,
  ChevronRight,
  CircleAlert,
  Clock,
  Inbox,
  Infinity as InfinityIcon,
  MessageCircle,
  Star,
  UserX,
  type LucideIcon,
} from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';

import { BookCover } from '@/components/book-cover';
import { PersonAvatar } from '@/components/person-avatar';
import { Section } from '@/components/section';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

import { useLoanSheets } from './loan-sheets';
import { toastError } from '@/lib/toast';
import { ButtonSpinner, WhatsAppButton } from './whatsapp-button';

type L = WithId<Loan>;

const first = shortName;

const TONES: Record<BannerTone, { box: string; icon: string; Icon: LucideIcon }> = {
  action: {
    box: 'border-amber-500/50 bg-amber-500/10',
    icon: 'text-amber-700 dark:text-amber-400',
    Icon: Inbox,
  },
  warning: {
    box: 'border-amber-500/50 bg-amber-500/10',
    icon: 'text-amber-700 dark:text-amber-400',
    Icon: Clock,
  },
  danger: {
    box: 'border-destructive/40 bg-destructive/10',
    icon: 'text-destructive',
    Icon: CircleAlert,
  },
  info: {
    box: 'border-sky-500/40 bg-sky-500/10',
    icon: 'text-sky-700 dark:text-sky-400',
    Icon: Clock,
  },
  success: {
    box: 'border-emerald-500/40 bg-emerald-500/10',
    icon: 'text-emerald-700 dark:text-emerald-400',
    Icon: Check,
  },
  muted: { box: 'border-border bg-muted/50', icon: 'text-muted-foreground', Icon: Clock },
};

export function LoanDetails({ loan, focusReview }: { loan: L; focusReview: boolean }) {
  const uid = useSessionStore((s) => s.user?.uid) ?? '';
  const now = useNow();
  const navigate = useNavigate();
  const loans = useMemo(() => [loan], [loan]);
  const people = useLoanPeople(loans);
  const sheets = useLoanSheets();
  const linkMap = useLinkMap();
  const { profile: me } = useMyProfile();

  const owner = loan.ownerId === uid;
  const name = people.name(loan);
  const phone = people.phone(loan);
  const greet = people.greetName(loan);
  const pickupNote = owner ? (me?.pickupNote ?? null) : people.pickupNote(loan);

  // "Lent to someone else · back around 12 Dec": the copy's due date, when I can read it.
  const wantsBack =
    !owner && loan.status === 'declined' && loan.declineReason === 'lentToSomeoneElse';
  const { item } = useItem(wantsBack ? loan.itemId : null);
  const { isWatchingBack, loading: watchesLoading } = useWatches();
  const { asBorrower } = useMyLoans();

  // A request-loan without a borrower, or one the server marked, means they left.
  const borrowerLeft = owner && !loan.borrowerUid && (!!loan.requestedAt || !!loan.borrowerLeftAt);
  const view = loanView({
    loan,
    uid,
    other: name,
    otherHasPhone: !!phone,
    pickupNote,
    backAround: backAroundFor(item, new Set(asBorrower.map((l) => l.id))),
    watchingBack: wantsBack && !watchesLoading ? isWatchingBack(loan.itemId) : undefined,
    // The copy came back since it went to someone else.
    copyAvailable: wantsBack && item?.loanState === 'available' && item.visibility === 'lendable',
    borrowerLeft,
    now,
  });
  // Once my review is saved, say so instead of asking again.
  const { data: myReview } = useDocData<Review>(
    view.showReview && uid ? `${COLLECTIONS.reviews}/${reviewId(loan.workId, uid)}` : null
  );
  const busy = sheets.busyId === loan.id;
  const copyOpenable = canOpenCopy(loan, uid, new Set(linkMap.keys()));
  const timeline = loanTimeline(loan, uid, name);
  const otherUid = owner ? loan.borrowerUid : loan.status === 'ownerLeft' ? null : loan.ownerId;

  const whatsapp = (text: string) => {
    if (phone) void openWhatsApp(phone, text);
  };
  const messageText = () => {
    if (loan.status === 'requested') {
      return owner
        ? requestReplyMessage(greet, loan.title)
        : requestFollowUpMessage(greet, loan.title);
    }
    if (view.phase === 'pickup') {
      return owner
        ? pickupOwnerMessage({ borrowerName: greet, title: loan.title, pickupNote })
        : pickupBorrowerMessage({ ownerName: greet, title: loan.title });
    }
    if (!owner && loan.status === 'active' && loan.notBackYetAt) {
      return notBackYetReplyMessage({ ownerName: greet, title: loan.title });
    }
    return loanChatMessage({ name: greet, title: loan.title });
  };

  const run = (action: LoanAction) => {
    switch (action) {
      case 'accept':
        return sheets.accept(loan);
      case 'decline':
      case 'cancelRequest':
      case 'markReturned':
      case 'gotItBack':
      case 'notBackYet':
      case 'notCollected':
        return sheets.confirm(action, loan);
      case 'changeDue':
        return sheets.changeDue(loan);
      case 'message':
        return whatsapp(messageText());
      case 'askMoreTime':
        return whatsapp(
          moreTimeMessage({ ownerName: greet, title: loan.title, dueDate: loan.dueDate })
        );
      case 'notPickingUp':
        return whatsapp(notPickingUpMessage({ ownerName: greet, title: loan.title }));
      case 'nudge':
        return whatsapp(nudgeLoanMessage(greet, loan));
      case 'addToWishlist':
        return void setWishlisted(uid, { workId: loan.workId, title: loan.title }, true)
          .then(() =>
            toast.success('Added to your wishlist', {
              description: 'We’ll tell you when someone you know has it.',
            })
          )
          .catch((e: unknown) => toastError(e));
      case 'stopNotify':
      case 'notifyMe': {
        const on = action === 'notifyMe';
        return void setWatchingBack(
          uid,
          { id: loan.itemId, workId: loan.workId, title: loan.title },
          on
        )
          .then(() => toast.success(on ? 'We’ll tell you when it’s back' : 'Notify me is off'))
          .catch((e: unknown) => toastError(e));
      }
      case 'askAgain':
        return void navigate(copyOpenable ? `/copy/${loan.itemId}` : `/book/${loan.workId}`);
    }
  };

  const primaryIsWhatsApp = !!view.primary && WHATSAPP_ACTIONS.includes(view.primary);

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_20rem] md:grid-rows-[auto_1fr] md:items-start md:gap-x-8">
      {/* 1. The book */}
      <div className="md:col-start-1">
        <BookRow loan={loan} owner={owner} name={name} copyOpenable={copyOpenable} />
      </div>

      {/* 2. State banner with every action for my role; beside the details on wide screens. */}
      <aside
        aria-label="Status and actions"
        className="md:sticky md:top-8 md:col-start-2 md:row-span-2 md:row-start-1"
      >
        <Banner view={view} name={name} busy={busy} onAction={run} />
      </aside>

      <div className="flex flex-col gap-6 md:col-start-1">
        {/* 3. The other person */}
        <Section title={owner ? 'Borrower' : 'Owner'}>
          <Card className="flex-row items-center gap-3 px-4 py-3">
            <PersonAvatar name={name} />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              {otherUid && !borrowerLeft ? (
                <Link
                  to={`/person/${otherUid}`}
                  className="self-start rounded-sm font-semibold outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  {name}
                </Link>
              ) : (
                <span className="font-semibold">{name}</span>
              )}
              <PersonLine>{people.profileAlias(loan)}</PersonLine>
              <PersonLine>{people.notInContacts(loan)}</PersonLine>
              {owner && !loan.borrowerUid && !borrowerLeft ? (
                <PersonLine>Not on LendShelf</PersonLine>
              ) : null}
              {borrowerLeft || loan.status === 'ownerLeft' ? (
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <UserX className="size-3" aria-hidden />
                  Left LendShelf
                </span>
              ) : null}
              {!owner && pickupNote?.trim() ? (
                <PersonLine>Pickup: {pickupNote.trim()}</PersonLine>
              ) : null}
            </div>
            {/* Hidden when the banner's main button is already a WhatsApp action. */}
            {phone && !primaryIsWhatsApp ? (
              <Button
                variant="outline"
                size="icon"
                onClick={() => whatsapp(messageText())}
                aria-label={`Message ${first(name)} on WhatsApp`}
                title={`Message ${first(name)} on WhatsApp`}
              >
                <MessageCircle className="size-[18px]" aria-hidden />
              </Button>
            ) : null}
          </Card>
        </Section>

        {/* 4. Due date */}
        {loan.status === 'active' || loan.status === 'returnPending' ? (
          <DueRow
            due={loan.dueDate?.toDate() ?? null}
            now={now}
            onChange={owner && loan.status === 'active' ? () => sheets.changeDue(loan) : undefined}
          />
        ) : null}

        {/* 5. The request note */}
        {loan.message ? (
          <figure className="flex flex-col gap-1 rounded-lg bg-muted px-4 py-3">
            <figcaption className="text-xs font-medium text-muted-foreground">
              {owner ? `${first(name)} wrote` : 'You wrote'}
            </figcaption>
            <blockquote className="whitespace-pre-line text-sm">{loan.message}</blockquote>
          </figure>
        ) : null}

        {/* 6. How was it? (borrower, after a normal return) */}
        {view.showReview ? (
          <Card
            className={cn(
              'items-center gap-2 px-4 py-4 text-center',
              focusReview && 'border-primary'
            )}
          >
            <h2 className="font-semibold">{myReview ? 'Your review' : 'How was it?'}</h2>
            <StarLinks workId={loan.workId} value={myReview?.rating ?? 0} />
            <p className="text-xs text-muted-foreground">
              {myReview
                ? `Thanks. ${first(name)} and others can see it. Pick a star to change it.`
                : 'Pick a star to review it'}
            </p>
          </Card>
        ) : null}

        {/* 7. Timeline */}
        {timeline.length ? (
          <Section title="Timeline">
            <Card className="gap-0 px-4 py-2">
              <ol>
                {timeline.map((e, i) => (
                  <li key={e.key} className="flex gap-3 py-2">
                    <span className="flex flex-col items-center" aria-hidden>
                      <span className="mt-1.5 size-2 rounded-full bg-muted-foreground" />
                      {i < timeline.length - 1 ? (
                        <span className="mt-1 w-px flex-1 bg-border" />
                      ) : null}
                    </span>
                    <span className="flex-1 text-sm">{e.label}</span>
                    <time
                      dateTime={e.at.toISOString()}
                      title={formatLongDate(e.at)}
                      className="text-xs text-muted-foreground"
                    >
                      {formatShortDate(e.at, now)}
                    </time>
                  </li>
                ))}
              </ol>
            </Card>
          </Section>
        ) : null}
      </div>

      {sheets.element}
    </div>
  );
}

function PersonLine({ children }: { children: ReactNode }) {
  if (!children) return null;
  return <span className="text-xs text-muted-foreground">{children}</span>;
}

function BookRow({
  loan,
  owner,
  name,
  copyOpenable,
}: {
  loan: L;
  owner: boolean;
  name: string;
  copyOpenable: boolean;
}) {
  const body = (
    <>
      <BookCover uri={loan.coverUrl} title={loan.title} size="sm" />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-lg font-bold leading-6">{loan.title}</span>
        <span className="text-sm text-muted-foreground">
          {owner ? 'Your book' : `${first(name)}’s book`}
        </span>
      </span>
    </>
  );
  return copyOpenable ? (
    <Link
      to={`/copy/${loan.itemId}`}
      className="-m-2 flex items-center gap-3 rounded-xl p-2 outline-none transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      {body}
      <ChevronRight className="size-[18px] shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  ) : (
    <div className="flex items-center gap-3">{body}</div>
  );
}

function Banner({
  view,
  name,
  busy,
  onAction,
}: {
  view: LoanView;
  name: string;
  busy: boolean;
  onAction(a: LoanAction): void;
}) {
  const tone = TONES[view.banner.tone];
  const label = (a: LoanAction) => actionLabel(a, view, name);
  const isWa = (a: LoanAction) => WHATSAPP_ACTIONS.includes(a);
  const primary = view.primary;
  return (
    <div className={cn('flex flex-col gap-4 rounded-xl border p-4', tone.box)}>
      <div className="flex gap-3">
        <tone.Icon className={cn('mt-0.5 size-5 shrink-0', tone.icon)} aria-hidden />
        {/* Only the status is live: a change (accepted, closed) is read out. */}
        <div aria-live="polite" className="flex flex-1 flex-col gap-0.5">
          <h2 className="text-base font-semibold">{view.banner.title}</h2>
          {view.banner.detail ? (
            <p className="text-sm text-muted-foreground">{view.banner.detail}</p>
          ) : null}
        </div>
      </div>
      {primary || view.secondary.length ? (
        <div className="flex flex-col gap-2">
          {primary ? (
            isWa(primary) ? (
              <WhatsAppButton size="lg" label={label(primary)} onClick={() => onAction(primary)} />
            ) : (
              <Button size="lg" disabled={busy} onClick={() => onAction(primary)}>
                {busy ? <ButtonSpinner /> : null}
                {label(primary)}
              </Button>
            )
          ) : null}
          {view.secondary.length ? (
            <div className="flex flex-wrap gap-2">
              {view.secondary.map((a) => (
                <Button
                  key={a}
                  variant="outline"
                  className="min-w-32 flex-1"
                  disabled={busy && !isWa(a)}
                  onClick={() => onAction(a)}
                >
                  {isWa(a) ? <MessageCircle aria-hidden /> : null}
                  {label(a)}
                </Button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
      {view.tertiary.length ? (
        <div className="-mx-2 flex flex-wrap">
          {view.tertiary.map((a) => (
            <Button
              key={a}
              variant="ghost"
              size="sm"
              disabled={busy && !isWa(a)}
              onClick={() => onAction(a)}
            >
              {a === 'changeDue' ? <CalendarClock aria-hidden /> : null}
              {label(a)}
            </Button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** `due` null: no due date; the owner can set one ("Set date"). */
function DueRow({ due, now, onChange }: { due: Date | null; now: Date; onChange?: () => void }) {
  const overdue = isOverdue(due, now);
  const hint = !due
    ? NO_DUE_DATE_HINT
    : overdue
      ? dueLabel(due, now).replace(/^overdue (.*)$/, '$1 overdue')
      : relativeDueHint(due, now);
  const heading = due ? `Due ${formatLongDate(due)}` : 'No due date';
  const Icon = due ? CalendarDays : InfinityIcon;
  return (
    <div className="flex min-h-12 items-center gap-3 rounded-xl border bg-card px-4 py-3">
      <Icon className="size-[18px] shrink-0 text-muted-foreground" aria-hidden />
      <div className="flex flex-1 flex-col">
        <span className="font-medium">{heading}</span>
        <span
          className={cn(
            'text-xs',
            overdue ? 'font-medium text-destructive' : 'text-muted-foreground'
          )}
        >
          {hint}
        </span>
      </div>
      {onChange ? (
        <Button variant="link" size="sm" onClick={onChange}>
          {due ? 'Change due date' : 'Set a due date'}
        </Button>
      ) : null}
    </div>
  );
}

/** Five stars; each opens the review page with that rating picked. */
function StarLinks({ workId, value }: { workId: string; value: number }) {
  return (
    <div role="group" aria-label="Rating" className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <Link
          key={n}
          to={`/review/${workId}?rating=${n}`}
          aria-label={`${n} star${n === 1 ? '' : 's'}`}
          aria-current={n === value ? 'true' : undefined}
          className="rounded-md p-1 outline-none transition-transform hover:scale-110 focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Star
            className={cn(
              'size-8',
              n <= value ? 'fill-amber-400 text-amber-500' : 'text-muted-foreground'
            )}
            aria-hidden
          />
        </Link>
      ))}
    </div>
  );
}
