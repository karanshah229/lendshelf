/**
 * Rows of the Loans ledger, shared by the Loans page and Loan history. Every row links to the
 * loan; a row's own button (Got it back, Message) sits beside the link.
 */
import { loanStatusLabel, recentLine } from '@lendshelf/core/features/loans/buckets';
import { backAroundFor } from '@lendshelf/core/features/loans/requests';
import { useItem } from '@lendshelf/core/hooks/use-items';
import { useMyLoans } from '@lendshelf/core/hooks/use-loans';
import { useWatches } from '@lendshelf/core/hooks/use-watches';
import { formatShortDate } from '@lendshelf/core/lib/dates';
import { cn } from '@lendshelf/core/lib/utils';
import type { Loan, WithId } from '@lendshelf/core/types/model';
import type { ReactNode } from 'react';

import { BookCover } from '@/components/book-cover';
import { ListRow } from '@/components/list-row';
import { Badge } from '@/components/ui/badge';

import { loanPath } from './needs-you-card';

type L = WithId<Loan>;
type BadgeTone = 'outline' | 'success' | 'warning';

const closedBadgeTone = (l: L): BadgeTone =>
  l.status === 'returned' ? 'success' : l.status === 'ownerLeft' ? 'warning' : 'outline';

export function LedgerRow({
  loan,
  line,
  danger,
  muted,
  note,
  badge,
  badgeTone = 'outline',
  action,
}: {
  loan: L;
  line: string;
  danger?: boolean;
  /** Returned or waiting for the owner: only the cover is dimmed; the line says why. */
  muted?: boolean;
  note?: string | null;
  badge?: string;
  badgeTone?: BadgeTone;
  action?: ReactNode;
}) {
  return (
    <ListRow
      to={loanPath(loan.id)}
      leading={
        <BookCover
          uri={loan.coverUrl}
          title={loan.title}
          size="xs"
          className={cn(muted && 'opacity-60')}
        />
      }
      title={loan.title}
      subtitle={<span className={cn(danger && 'font-medium text-destructive')}>{line}</span>}
      meta={note}
      trailing={badge ? <Badge variant={badgeTone}>{badge}</Badge> : undefined}
      action={action}
    />
  );
}

/**
 * A row in the Loans page's History preview. For my request that went to someone else it reads
 * the copy (when I still can) for "back around 12 Dec", and says "We'll tell you when it's back".
 */
export function RecentRow({
  loan,
  uid,
  name,
  now,
}: {
  loan: L;
  uid: string;
  name: string;
  now: Date;
}) {
  const lentElsewhere =
    loan.ownerId !== uid &&
    loan.status === 'declined' &&
    loan.declineReason === 'lentToSomeoneElse';
  const { item } = useItem(lentElsewhere ? loan.itemId : null);
  const { isWatchingBack } = useWatches();
  const { asBorrower } = useMyLoans();
  const backAround = backAroundFor(item, new Set(asBorrower.map((l) => l.id)));
  return (
    <LedgerRow
      loan={loan}
      line={recentLine(loan, uid, name, { now, backAround })}
      note={
        loan.status === 'ownerLeft'
          ? 'If you still have it, message them on WhatsApp if you still have their number.'
          : lentElsewhere && isWatchingBack(loan.itemId)
            ? 'We’ll tell you when it’s back'
            : null
      }
      badge={lentElsewhere ? undefined : loanStatusLabel(loan)}
      badgeTone={closedBadgeTone(loan)}
    />
  );
}

/** A row on the Loan history page: the closed line, the date it closed and the status badge. */
export function HistoryRow({
  loan,
  uid,
  name,
  now,
}: {
  loan: L;
  uid: string;
  name: string;
  now: Date;
}) {
  const when = loan.returnedAt ?? loan.updatedAt;
  return (
    <LedgerRow
      loan={loan}
      line={[recentLine(loan, uid, name, { now }), when ? formatShortDate(when, now) : null]
        .filter(Boolean)
        .join(' · ')}
      badge={loanStatusLabel(loan)}
      badgeTone={closedBadgeTone(loan)}
    />
  );
}
