/**
 * Home's Needs-you section (UX §D4, R13): a "Needs you  n" heading with "Loans ›" beside it, the
 * most urgent card in full, then one line to Loans for everything else, "2 more need you: 1 request, 1 pickup · 3 out with friends ›". The status
 * strip folds into that line. With no cards but loans out, the heading is "On loan" and only
 * that line shows. Nothing when there is nothing to say. `NeedsYouList` stays mounted
 * even with no cards, because it owns the sheets (the accept success sheet outlives the card it
 * came from).
 */
import { router } from 'expo-router';
import { ArrowLeftRight, ChevronRight } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import type { Loan } from '@lendshelf/core/types/model';

import { homeNeedsYou, homeSummaryText, statusStripText } from '@lendshelf/core/features/home/home';
import { NeedsYouList } from '@/features/loans/needs-you-card';
import type { NeedsYouCard } from '@lendshelf/core/features/loans/needs-you';
import { SectionHeader, SeeAllLink } from '@/features/shared/ui';

type StripLoan = Pick<Loan, 'status' | 'dueDate'>;

export function HomeNeedsYou({
  cards,
  outWithFriends,
  withYou,
  now,
}: {
  cards: readonly NeedsYouCard[];
  outWithFriends: readonly StripLoan[];
  withYou: readonly StripLoan[];
  now: Date;
}) {
  const { shown } = homeNeedsYou(cards);
  const summary = homeSummaryText(
    cards.slice(shown.length),
    statusStripText(outWithFriends, withYou, now)
  );
  return (
    <View className={shown.length || summary ? 'gap-2' : undefined}>
      {cards.length ? (
        <SectionHeader
          title="Needs you"
          count={cards.length}
          className="mb-1"
          action={
            <SeeAllLink
              label="Loans"
              section="Needs you"
              onPress={() => router.navigate('/loans')}
            />
          }
        />
      ) : summary ? (
        <SectionHeader title="On loan" className="mb-1" />
      ) : null}
      <NeedsYouList cards={shown} compact />
      {summary ? (
        <Pressable
          onPress={() => router.navigate('/loans')}
          accessibilityRole="link"
          accessibilityLabel={`${summary}. Opens Loans`}
          // 40 dp strip, 48 dp touch target (F8). Wraps at large font sizes.
          hitSlop={{ top: 4, bottom: 4 }}
          className="min-h-12 flex-row items-center gap-2 rounded-lg bg-muted/60 px-3 py-2 active:bg-accent"
        >
          <Icon as={ArrowLeftRight} size={14} className="text-muted-foreground" />
          <Text className="flex-1 text-sm">{summary}</Text>
          <Icon as={ChevronRight} size={16} className="text-muted-foreground" />
        </Pressable>
      ) : null}
    </View>
  );
}
