/**
 * One Needs-you card: one thing I have to act on, with at most one filled button. The book
 * title links to the loan (the whole card is clickable); the buttons sit above that link.
 * Use through `NeedsYouList`, which owns the dialogs.
 */
import { expiryLabel } from '@lendshelf/core/features/loans/buckets';
import {
  moreTimeMessage,
  notBackYetReplyMessage,
  nudgeLoanMessage,
  openWhatsApp,
  pickupBorrowerMessage,
  requestFollowUpMessage,
  requestReplyMessage,
} from '@lendshelf/core/features/loans/messages';
import { cardLoans, type NeedsYouCard as Card } from '@lendshelf/core/features/loans/needs-you';
import type { LoanPeople } from '@lendshelf/core/features/loans/use-loan-people';
import { joinNames, shortName } from '@lendshelf/core/features/shared/people';
import { dueLabel, timeAgo } from '@lendshelf/core/lib/dates';
import { cn } from '@lendshelf/core/lib/utils';
import { useDismissedStore } from '@lendshelf/core/stores/dismissed';
import type { Loan, WithId } from '@lendshelf/core/types/model';
import {
  CalendarClock,
  Check,
  CircleAlert,
  Clock,
  Inbox,
  MessageCircle,
  PackageCheck,
  Undo2,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { Link } from 'react-router';

import { BookCover } from '@/components/book-cover';
import { Button } from '@/components/ui/button';

import type { LoanSheets } from './loan-sheets';
import { ButtonSpinner } from './whatsapp-button';

type L = WithId<Loan>;

const first = shortName;
/** Longest request note shown on a card; the loan page shows all of it. */
const QUOTE_MAX = 60;

export const loanPath = (loanId: string) => `/loan/${loanId}`;

/** Shortens visible text to `max` characters with an ellipsis. */
export function clipText(text: string, max: number): string {
  const t = text.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, Math.max(1, max - 1)).trimEnd()}…`;
}

/** "overdue 3 days" → "3 days overdue". */
const overdueFirst = (label: string) => label.replace(/^overdue (.*)$/, '$1 overdue');

export function NeedsYouCard({
  card,
  people,
  sheets,
  onChoose,
}: {
  card: Card;
  people: LoanPeople;
  sheets: LoanSheets;
  /** Grouped request card: open the chooser with these requests. */
  onChoose(loans: L[]): void;
}) {
  const loan = card.kind === 'requests' ? card.loans[0]! : card.loan;
  const name = people.name(loan);
  const phone = people.phone(loan);
  const greet = people.greetName(loan);
  const busy = cardLoans(card).some((l) => l.id === sheets.busyId);
  /** The spinner goes on the button whose action is running; the others are disabled. */
  const running = (kind: NonNullable<LoanSheets['busyKind']>) => busy && sheets.busyKind === kind;
  const wa = (text: string) => (phone ? () => void openWhatsApp(phone, text) : undefined);
  const to = loanPath(loan.id);

  switch (card.kind) {
    case 'requests': {
      if (card.loans.length > 1) {
        const names = card.loans.map((l) => first(people.name(l)));
        // "Not in your contacts · number" for each one-way requester.
        const oneWay = card.loans
          .map((l) => {
            const cue = people.notInContacts(l);
            return cue ? `${first(people.name(l))}: ${cue}` : null;
          })
          .filter(Boolean)
          .join('\n');
        return (
          <Shell
            loan={loan}
            icon={Inbox}
            tone="action"
            onOpen={() => onChoose(card.loans)}
            before={`${card.loans.length} people want `}
            context={`${joinNames(names, 10)} · first asked ${loan.requestedAt ? timeAgo(loan.requestedAt) : 'recently'}`}
            note={oneWay || null}
          >
            {card.loans.length === 2 ? (
              // With two requesters, pick on the card; the due-date dialog is the confirm. Both
              // are outline: no ordering rule, the owner picks.
              card.loans.map((l) => (
                <Secondary
                  key={l.id}
                  label={`Lend to ${first(people.name(l))}`}
                  icon={Check}
                  busy={busy}
                  onClick={() => sheets.accept(l)}
                />
              ))
            ) : (
              <Primary
                label="Choose who"
                icon={Check}
                busy={busy}
                onClick={() => onChoose(card.loans)}
              />
            )}
          </Shell>
        );
      }
      return (
        <Shell
          loan={loan}
          icon={Inbox}
          tone="action"
          to={to}
          before={`${name} wants `}
          // The expiry must never be cut off: a long note is shortened on the card instead.
          context={[
            loan.message ? `“${clipText(loan.message, QUOTE_MAX)}”` : null,
            expiryLabel(loan),
          ]
            .filter(Boolean)
            .join(' · ')}
          note={people.notInContacts(loan)}
        >
          <Primary
            label="Accept"
            icon={Check}
            busy={busy}
            spinning={running('accept')}
            onClick={() => sheets.accept(loan)}
          />
          <Secondary
            label="Decline"
            icon={X}
            busy={busy}
            spinning={running('decline')}
            onClick={() => sheets.confirm('decline', loan)}
          />
          {phone ? (
            <IconAction
              icon={MessageCircle}
              label={`Message ${first(name)} on WhatsApp`}
              onClick={wa(requestReplyMessage(greet, loan.title))!}
            />
          ) : null}
        </Shell>
      );
    }
    case 'saysReturned':
      return (
        <Shell
          loan={loan}
          icon={Undo2}
          tone="action"
          to={to}
          before={`${name} says they returned `}
          context="Confirm when you have it"
        >
          {/* One click: the borrower already said it's back, so both sides agree. */}
          <Primary
            label="Got it back"
            icon={PackageCheck}
            busy={busy}
            spinning={running('gotItBack')}
            onClick={() => sheets.gotItBackNow(loan)}
          />
          <Secondary
            label="Not back yet"
            icon={X}
            busy={busy}
            spinning={running('notBackYet')}
            onClick={() => sheets.confirm('notBackYet', loan)}
          />
        </Shell>
      );
    case 'overdueLent': {
      const nudge = wa(nudgeLoanMessage(greet, loan));
      return (
        <Shell
          loan={loan}
          icon={CircleAlert}
          tone="danger"
          to={to}
          after={` with ${name}`}
          context={`${card.daysOverdue} day${card.daysOverdue === 1 ? '' : 's'} overdue`}
          contextDanger
        >
          {nudge ? (
            <>
              <Primary label="Nudge on WhatsApp" icon={MessageCircle} busy={busy} onClick={nudge} />
              <Secondary
                label="Got it back"
                icon={PackageCheck}
                busy={busy}
                onClick={() => sheets.confirm('gotItBack', loan)}
              />
            </>
          ) : (
            <Primary
              label="Got it back"
              icon={PackageCheck}
              busy={busy}
              onClick={() => sheets.confirm('gotItBack', loan)}
            />
          )}
          <IconAction
            icon={CalendarClock}
            label="Change due date"
            onClick={() => sheets.changeDue(loan)}
          />
        </Shell>
      );
    }
    case 'dueBorrowed': {
      const label = dueLabel(loan.dueDate);
      const overdue = label.startsWith('overdue');
      const more = wa(
        moreTimeMessage({ ownerName: greet, title: loan.title, dueDate: loan.dueDate })
      );
      return (
        <Shell
          loan={loan}
          icon={overdue ? CircleAlert : Clock}
          tone={overdue ? 'danger' : 'warning'}
          to={to}
          after={` from ${name}`}
          context={overdue ? overdueFirst(label) : label}
          contextDanger={overdue}
        >
          <Primary
            label="I’ve returned it"
            icon={PackageCheck}
            busy={busy}
            onClick={() => sheets.confirm('markReturned', loan)}
          />
          {more ? (
            <Secondary label="Ask for more time" icon={MessageCircle} onClick={more} />
          ) : null}
        </Shell>
      );
    }
    case 'notBackYet': {
      // The owner said "Not back yet": talk first; "I've returned it" stays as secondary.
      const msg = wa(notBackYetReplyMessage({ ownerName: greet, title: loan.title }));
      const label = loan.dueDate ? dueLabel(loan.dueDate) : null;
      const overdue = !!label?.startsWith('overdue');
      return (
        <Shell
          loan={loan}
          icon={overdue ? CircleAlert : Clock}
          tone={overdue ? 'danger' : 'warning'}
          to={to}
          before={`${first(name)} hasn’t got `}
          after=" back yet"
          context={label ? (overdue ? overdueFirst(label) : label) : null}
          contextDanger={overdue}
        >
          {msg ? (
            <>
              <Primary label={`Message ${first(name)}`} icon={MessageCircle} onClick={msg} />
              <Secondary
                label="I’ve returned it"
                icon={PackageCheck}
                busy={busy}
                onClick={() => sheets.confirm('markReturned', loan)}
              />
            </>
          ) : (
            <Primary
              label="I’ve returned it"
              icon={PackageCheck}
              busy={busy}
              onClick={() => sheets.confirm('markReturned', loan)}
            />
          )}
        </Shell>
      );
    }
    case 'pickup': {
      const note = people.pickupNote(loan)?.trim();
      const msg = wa(pickupBorrowerMessage({ ownerName: greet, title: loan.title }));
      return (
        <Shell
          loan={loan}
          icon={Check}
          tone="action"
          to={to}
          before={`${first(name)} said yes to `}
          context={
            note ? `Pick up from ${first(name)} · pickup: ${note}` : `Pick up from ${first(name)}`
          }
        >
          {msg ? (
            <Primary label={`Message ${first(name)}`} icon={MessageCircle} onClick={msg} />
          ) : null}
        </Shell>
      );
    }
    case 'otherAccepted': {
      // "Asha said yes to Sapiens. Cancel your request to Kabir?"
      const yes = first(people.name(card.accepted));
      const expiry = expiryLabel(loan);
      return (
        <Shell
          loan={card.accepted}
          icon={Clock}
          tone="action"
          to={to}
          before={`${yes} said yes to `}
          after={`. Cancel your request to ${first(name)}?`}
          context={expiry ? `Your request ${expiry}` : null}
        >
          <Primary
            label="Cancel the other request"
            icon={X}
            busy={busy}
            onClick={() => sheets.confirm('cancelRequest', loan)}
          />
          <Secondary
            label="Keep both"
            icon={Check}
            busy={busy}
            onClick={() => useDismissedStore.getState().dismiss(card.key)}
          />
        </Shell>
      );
    }
    case 'requestExpiring': {
      const msg = wa(requestFollowUpMessage(greet, loan.title));
      return (
        <Shell
          loan={loan}
          icon={Clock}
          tone="warning"
          to={to}
          heading={`Your request to ${name} ${expiryLabel(loan) ?? 'expires soon'}`}
          context={loan.title}
        >
          {msg ? (
            <Primary label={`Message ${first(name)}`} icon={MessageCircle} onClick={msg} />
          ) : null}
        </Shell>
      );
    }
  }
}

// ---------- Building blocks ----------

type Tone = 'action' | 'warning' | 'danger';

const openClass =
  'rounded-sm font-semibold outline-none after:absolute after:inset-0 after:rounded-xl after:content-[""] hover:underline focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50';

function Shell({
  loan,
  icon: Icon,
  tone,
  before,
  after,
  heading,
  context,
  contextDanger,
  note,
  to,
  onOpen,
  children,
}: {
  loan: L;
  icon: LucideIcon;
  tone: Tone;
  /** Words before and after the linked book title. */
  before?: string;
  after?: string;
  /** A heading that isn't built around the title: the whole heading is the link. */
  heading?: string;
  /** Status in words; never truncated. */
  context?: string | null;
  contextDanger?: boolean;
  note?: string | null;
  /** The loan page; or `onOpen` for a card that opens a dialog instead. */
  to?: string;
  onOpen?: () => void;
  children: ReactNode;
}) {
  const headingId = useId();
  const label = heading ?? loan.title;
  const opener = to ? (
    <Link to={to} className={openClass}>
      {label}
    </Link>
  ) : (
    <button type="button" onClick={onOpen} className={cn(openClass, 'text-left')}>
      {label}
    </button>
  );
  return (
    <article
      aria-labelledby={headingId}
      className={cn(
        'relative flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm transition-colors hover:bg-accent/40',
        tone === 'danger' ? 'border-destructive/40' : 'border-amber-500/50'
      )}
    >
      <div className="flex gap-3">
        <BookCover uri={loan.coverUrl} title={loan.title} size="xs" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h3 id={headingId} className="text-[15px] font-normal leading-5">
            {heading ? null : before}
            {opener}
            {heading ? null : after}
          </h3>
          {context ? (
            <p
              className={cn(
                'flex items-start gap-1 text-xs',
                contextDanger ? 'font-medium text-destructive' : 'text-muted-foreground'
              )}
            >
              <Icon className="mt-px size-3 shrink-0" aria-hidden />
              <span>{context}</span>
            </p>
          ) : null}
          {note ? (
            <p className="whitespace-pre-line text-xs text-muted-foreground">{note}</p>
          ) : null}
        </div>
      </div>
      {/* Above the card's stretched link, so the buttons get their own clicks. */}
      <div className="relative z-10 flex flex-wrap items-center gap-2">{children}</div>
    </article>
  );
}

function Primary({
  label,
  icon: Icon,
  onClick,
  busy,
  spinning,
}: {
  label: string;
  icon: LucideIcon;
  onClick(): void;
  /** Disabled while any action on the card runs. */
  busy?: boolean;
  /** This button's own action is running (defaults to `busy`). */
  spinning?: boolean;
}) {
  return (
    <Button className="min-w-fit flex-1" onClick={onClick} disabled={busy}>
      {(spinning ?? busy) ? <ButtonSpinner /> : <Icon aria-hidden />}
      {label}
    </Button>
  );
}

function Secondary({
  label,
  icon: Icon,
  onClick,
  busy,
  spinning,
}: {
  label: string;
  icon: LucideIcon;
  onClick(): void;
  busy?: boolean;
  spinning?: boolean;
}) {
  return (
    <Button variant="outline" className="min-w-fit flex-1" onClick={onClick} disabled={busy}>
      {spinning ? <ButtonSpinner /> : <Icon aria-hidden />}
      {label}
    </Button>
  );
}

function IconAction({
  icon: Icon,
  label,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  onClick(): void;
}) {
  return (
    <Button variant="ghost" size="icon" onClick={onClick} aria-label={label} title={label}>
      <Icon className="size-[18px]" aria-hidden />
    </Button>
  );
}
