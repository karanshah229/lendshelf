import { History, SearchX } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { SectionList, View } from 'react-native';

import { EmptyState, LoadErrorState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { useMyLoans } from '@lendshelf/core/hooks/use-loans';
import { useSessionStore } from '@lendshelf/core/stores/session';
import type { Loan, WithId } from '@lendshelf/core/types/model';

import { bucketLoans, type HistoryFilter } from '@lendshelf/core/features/loans/buckets';
import {
  groupHistoryByMonth,
  HISTORY_FILTERS,
  HISTORY_PAGE,
  historyCounts,
  searchHistory,
  type HistoryMonth,
} from '@lendshelf/core/features/loans/history';
import { HistoryRow } from '@/features/loans/ledger-rows';
import { useLoanPeople } from '@lendshelf/core/features/loans/use-loan-people';
import { useNow } from '@lendshelf/core/features/loans/use-needs-you';
import { ListFilterBar } from '@/features/shared/list-filter-bar';

type L = WithId<Loan>;

const countLine = (shown: number, total: number) =>
  shown === total
    ? `${total} finished ${total === 1 ? 'loan or request' : 'loans and requests'}`
    : `${shown} of ${total}`;

/**
 * Loan history (Loans › History › See all): every finished loan and request, newest first,
 * grouped by month, with search (title or person) and the All / Lent / Borrowed / Requests chips.
 * Rows open the Loan screen.
 */
export default function LoanHistoryScreen() {
  const uid = useSessionStore((s) => s.user?.uid) ?? '';
  const { asOwner, asBorrower, loading, error, retry } = useMyLoans();
  const now = useNow();
  const history = useMemo(
    () => bucketLoans(uid, asOwner, asBorrower).history,
    [uid, asOwner, asBorrower]
  );
  const people = useLoanPeople(history);

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [shown, setShown] = useState(HISTORY_PAGE);

  const counts = useMemo(() => historyCounts(history, uid), [history, uid]);
  const options = useMemo(
    () => HISTORY_FILTERS.map((f) => ({ ...f, count: counts[f.key] })),
    [counts]
  );
  const matches = useMemo(
    () => searchHistory(history, { uid, filter, query, name: people.name }),
    [history, uid, filter, query, people]
  );
  const sections = useMemo(
    () => groupHistoryByMonth(matches.slice(0, shown), now),
    [matches, shown, now]
  );

  const changeQuery = (q: string) => {
    setQuery(q);
    setShown(HISTORY_PAGE);
  };
  const changeFilter = (f: HistoryFilter) => {
    setFilter(f);
    setShown(HISTORY_PAGE);
  };

  let body;
  if (loading) {
    body = (
      // Skeletons say nothing to a screen reader on their own (WCAG 4.1.3).
      <View
        className="gap-3 px-4 pt-4"
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Loading your loan history"
      >
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-16 w-full rounded-lg" />
        ))}
      </View>
    );
  } else if (error) {
    body = <LoadErrorState title="Couldn’t load your loans" onRetry={retry} />;
  } else if (!history.length) {
    body = (
      <EmptyState
        icon={History}
        title="No loan history yet"
        description="Books that come back and requests that close are listed here."
      />
    );
  } else {
    body = (
      <>
        <View className="px-4 pt-3">
          {/* Polite live region: a screen reader hears the new count after typing or a chip. */}
          <Text
            className="px-1 pb-2 text-sm text-muted-foreground"
            accessibilityLiveRegion="polite"
          >
            {countLine(matches.length, history.length)}
          </Text>
          <ListFilterBar
            query={query}
            onQueryChange={changeQuery}
            placeholder="Search by title or person"
            options={options}
            selected={filter}
            onSelect={changeFilter}
            filterLabel="Show loans"
          />
        </View>
        <SectionList<L, HistoryMonth>
          sections={sections}
          keyExtractor={(l) => l.id}
          stickySectionHeadersEnabled={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}
          renderSectionHeader={({ section }) => (
            <Text
              className="px-1 pb-1 pt-4 text-sm font-semibold text-muted-foreground"
              role="heading"
            >
              {section.title}
            </Text>
          )}
          renderItem={({ item }) => (
            <HistoryRow loan={item} uid={uid} name={people.name(item)} now={now} />
          )}
          ListEmptyComponent={
            query ? (
              <EmptyState
                icon={SearchX}
                title="No loans match"
                description={`Nothing in your loan history matches “${query.trim()}”.`}
              >
                <Button variant="outline" className="min-h-12" onPress={() => changeQuery('')}>
                  <Text>Clear search</Text>
                </Button>
              </EmptyState>
            ) : (
              <EmptyState icon={History} title="Nothing here yet">
                <Button variant="outline" className="min-h-12" onPress={() => changeFilter('all')}>
                  <Text>Show all</Text>
                </Button>
              </EmptyState>
            )
          }
          ListFooterComponent={
            matches.length > shown ? (
              <Button
                variant="outline"
                className="mt-4 min-h-12"
                onPress={() => setShown((n) => n + HISTORY_PAGE)}
                accessibilityLabel={`Show more, ${matches.length - shown} left`}
              >
                <Text>Show more</Text>
              </Button>
            ) : undefined
          }
        />
      </>
    );
  }

  return (
    <Screen scroll={false} header={<ScreenHeader title="Loan history" back />}>
      <View className="w-full max-w-2xl flex-1 self-center">{body}</View>
    </Screen>
  );
}
