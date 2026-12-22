import { router } from 'expo-router';
import { ArrowLeftRight, MessageCircle, PackageCheck, Send, UserPlus } from 'lucide-react-native';
import { useMemo, type ReactNode } from 'react';
import { View } from 'react-native';

import { EmptyState, LoadErrorState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { openRowLine, requestRowLine } from '@lendshelf/core/features/loans/buckets';
import {
  loansEmptyCopy,
  type LoansEmptyAction,
} from '@lendshelf/core/features/first-run/first-run';
import { goFindABook } from '@lendshelf/core/features/search/search-focus';
import { useInvite } from '@lendshelf/core/features/invite/use-invite';
import { HISTORY_PREVIEW } from '@lendshelf/core/features/loans/history';
import { LedgerRow, RecentRow } from '@/features/loans/ledger-rows';
import { useLoanSheets } from '@/features/loans/loan-sheets';
import { notBackYetReplyMessage, openWhatsApp } from '@lendshelf/core/features/loans/messages';
import { NeedsYouList } from '@/features/loans/needs-you-card';
import { useLoanPeople } from '@lendshelf/core/features/loans/use-loan-people';
import { useNeedsYou } from '@lendshelf/core/features/loans/use-needs-you';
import { shortName } from '@lendshelf/core/features/shared/people';
import { SectionHeader } from '@/features/shared/ui';
import { useMyItems } from '@lendshelf/core/hooks/use-items';
import { useLinks } from '@lendshelf/core/hooks/use-links';

/**
 * Loans: a summary sorted by who has to act (UX §D4). Needs you · Out with friends · With you ·
 * Your requests · History (the latest few; "See all" opens /loan-history). Every row opens the
 * Loan screen.
 */
export default function LoansScreen() {
  const { uid, cards, ledger, loading, error, retry, now, asOwner, asBorrower } = useNeedsYou();
  const allLoans = useMemo(() => [...asOwner, ...asBorrower], [asOwner, asBorrower]);
  const people = useLoanPeople(allLoans);
  const sheets = useLoanSheets();

  const header = (
    <ScreenHeader
      large
      title="Loans"
      right={
        <Button
          variant="outline"
          className="min-h-12"
          onPress={() => router.push('/pick-copy')}
          accessibilityLabel="Lend a book"
        >
          <Icon as={Send} size={15} />
          <Text>Lend a book</Text>
        </Button>
      }
    />
  );

  let body: ReactNode;
  if (loading) {
    body = (
      // Skeletons say nothing to a screen reader on their own (WCAG 4.1.3).
      <View
        className="gap-3"
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Loading your loans"
      >
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-28 w-full rounded-xl" />
        ))}
      </View>
    );
  } else if (error) {
    body = <LoadErrorState title="Couldn’t load your loans" onRetry={retry} />;
  } else {
    const { outWithFriends, withYou, yourRequests, history } = ledger;
    const empty =
      !cards.length &&
      !outWithFriends.length &&
      !withYou.length &&
      !yourRequests.length &&
      !history.length;
    body = empty ? (
      <LoansEmpty />
    ) : (
      // Each section ends with mb-8 rather than a gap on this View: NeedsYouList stays mounted
      // with no cards, and an empty child would still take a gap.
      <View className="pt-2">
        {cards.length ? <SectionHeader title="Needs you" count={cards.length} /> : null}
        {/* Always mounted: its sheets (e.g. the accept success sheet) outlive the last card. */}
        <NeedsYouList cards={cards} className={cards.length ? 'mb-8' : undefined} />

        {outWithFriends.length ? (
          <View className="mb-8">
            <SectionHeader title="Out with friends" count={outWithFriends.length} />
            <View className="gap-1">
              {outWithFriends.map((l) => {
                const line = openRowLine(l, uid, people.name(l), now);
                return (
                  <LedgerRow
                    key={l.id}
                    loan={l}
                    line={line.text}
                    danger={line.overdue}
                    trailing={
                      <Button
                        variant="outline"
                        size="sm"
                        className="min-h-12"
                        disabled={sheets.busyId === l.id}
                        onPress={() => sheets.confirm('gotItBack', l)}
                        accessibilityLabel={`Got ${l.title} back`}
                      >
                        <Icon as={PackageCheck} size={14} />
                        <Text>Got it back</Text>
                      </Button>
                    }
                  />
                );
              })}
            </View>
          </View>
        ) : null}

        {withYou.length ? (
          <View className="mb-8">
            <SectionHeader title="With you" count={withYou.length} />
            <View className="gap-1">
              {withYou.map((l) => {
                const line = openRowLine(l, uid, people.name(l), now);
                const phone = people.phone(l);
                // QA B1: after "Not back yet", the row offers the WhatsApp reply (E4).
                const notBack = l.status === 'active' && !!l.notBackYetAt && !!phone;
                return (
                  <LedgerRow
                    key={l.id}
                    loan={l}
                    line={line.text}
                    danger={line.overdue}
                    muted={l.status === 'returnPending'}
                    trailing={
                      notBack ? (
                        <Button
                          variant="outline"
                          size="sm"
                          className="min-h-12"
                          onPress={() =>
                            void openWhatsApp(
                              phone,
                              notBackYetReplyMessage({
                                ownerName: people.greetName(l),
                                title: l.title,
                              })
                            )
                          }
                          accessibilityLabel={`Message ${shortName(people.name(l))} on WhatsApp`}
                        >
                          <Icon as={MessageCircle} size={14} />
                          <Text>Message</Text>
                        </Button>
                      ) : undefined
                    }
                  />
                );
              })}
            </View>
          </View>
        ) : null}

        {yourRequests.length ? (
          <View className="mb-8">
            <SectionHeader title="Your requests" count={yourRequests.length} />
            <View className="gap-1">
              {yourRequests.map((l) => (
                <LedgerRow key={l.id} loan={l} line={requestRowLine(l, people.name(l), now)} />
              ))}
            </View>
          </View>
        ) : null}

        {history.length ? (
          <View className="mb-8">
            <SectionHeader
              title="History"
              count={history.length}
              onSeeAll={() => router.push('/loan-history')}
            />
            <View className="gap-1">
              {history.slice(0, HISTORY_PREVIEW).map((l) => (
                <RecentRow key={l.id} loan={l} uid={uid} name={people.name(l)} now={now} />
              ))}
            </View>
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <Screen safeBottom={false} header={header} className="pt-0">
      {body}
      {sheets.element}
    </Screen>
  );
}

/**
 * No loans yet (E2a): one primary chosen by the user's situation: Find a book when friends are
 * on LendShelf, else Add your books or Lend a book; Invite friends while the circle is empty.
 */
function LoansEmpty() {
  const { links, loading: linksLoading } = useLinks();
  const { items, loading: itemsLoading } = useMyItems();
  const invite = useInvite();
  if (linksLoading || itemsLoading) return null;
  const copy = loansEmptyCopy({ hasPeople: links.length > 0, hasBooks: items.length > 0 });
  const go: Record<LoansEmptyAction, () => void> = {
    findBook: goFindABook,
    addBooks: () => router.push('/add'),
    lend: () => router.push('/pick-copy'),
  };
  return (
    <EmptyState icon={ArrowLeftRight} title={copy.title} description={copy.body} className="py-10">
      <Button className="min-h-12" onPress={go[copy.primary.action]}>
        <Text>{copy.primary.label}</Text>
      </Button>
      {links.length === 0 ? (
        <Button variant="outline" className="min-h-12" onPress={() => void invite()}>
          <Icon as={UserPlus} size={16} />
          <Text>Invite friends</Text>
        </Button>
      ) : null}
    </EmptyState>
  );
}
