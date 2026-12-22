/**
 * Rows of the Loans ledger, shared by the Loans tab and the Loan history page. Every row opens
 * the Loan screen.
 */
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { BookCover } from '@/components/book-cover';
import { Badge } from '@/components/ui/badge';
import { Text } from '@/components/ui/text';
import { useItem } from '@lendshelf/core/hooks/use-items';
import { useMyLoans } from '@lendshelf/core/hooks/use-loans';
import { useWatches } from '@lendshelf/core/hooks/use-watches';
import { formatShortDate } from '@lendshelf/core/lib/dates';
import { cn } from '@lendshelf/core/lib/utils';
import type { Loan, WithId } from '@lendshelf/core/types/model';

import { loanStatusLabel, recentLine } from '@lendshelf/core/features/loans/buckets';
import { openLoan } from '@/features/loans/needs-you-card';
import { backAroundFor } from '@lendshelf/core/features/loans/requests';

type L = WithId<Loan>;

const closedBadgeTone = (l: L) =>
  l.status === 'returned' ? 'success' : l.status === 'ownerLeft' ? 'warning' : 'outline';

export function LedgerRow({
  loan,
  line,
  danger,
  muted,
  note,
  badge,
  badgeTone = 'outline',
  trailing,
}: {
  loan: L;
  line: string;
  danger?: boolean;
  muted?: boolean;
  note?: string | null;
  badge?: string;
  badgeTone?: 'outline' | 'success' | 'warning';
  trailing?: ReactNode;
}) {
  return (
    <View className="flex-row items-center gap-2 rounded-lg">
      <Pressable
        onPress={() => openLoan(loan.id)}
        accessibilityRole="button"
        // Everything the row shows, in words: status, note and badge (F8).
        accessibilityLabel={[loan.title, line, note, badge].filter(Boolean).join(', ')}
        accessibilityHint="Opens the loan"
        className="min-h-12 flex-1 flex-row items-center gap-3 rounded-lg px-1 py-2 active:bg-accent"
      >
        {/* Only the cover is dimmed for a muted row (returned, waiting for the owner): the row
            still opens the loan, and dimming its text took it to 2.3:1 (WCAG 1.4.3). The line
            says the state in words. */}
        <View className={cn(muted && 'opacity-60')}>
          <BookCover uri={loan.coverUrl} title={loan.title} size="xs" />
        </View>
        <View className="flex-1 gap-0.5">
          <Text className="text-sm font-semibold" numberOfLines={2}>
            {loan.title}
          </Text>
          <Text
            className={cn(
              'text-xs',
              danger ? 'font-medium text-destructive' : 'text-muted-foreground'
            )}
          >
            {line}
          </Text>
          {note ? <Text className="text-xs text-muted-foreground">{note}</Text> : null}
        </View>
        {badge ? (
          <Badge variant={badgeTone}>
            <Text>{badge}</Text>
          </Badge>
        ) : null}
      </Pressable>
      {trailing}
    </View>
  );
}

/**
 * A row in the Loans tab's History preview. For my request that was "Lent to someone else" it
 * reads the copy (when I still can) for "back around 12 Dec", and says "We'll tell you when it's
 * back" (E4, E5).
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
