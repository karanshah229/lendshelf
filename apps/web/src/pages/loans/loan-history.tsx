import { bucketLoans, type HistoryFilter } from '@lendshelf/core/features/loans/buckets';
import {
  groupHistoryByMonth,
  HISTORY_FILTERS,
  HISTORY_PAGE,
  historyCounts,
  searchHistory,
} from '@lendshelf/core/features/loans/history';
import { useLoanPeople } from '@lendshelf/core/features/loans/use-loan-people';
import { useNow } from '@lendshelf/core/features/loans/use-needs-you';
import { useMyLoans } from '@lendshelf/core/hooks/use-loans';
import { useSessionStore } from '@lendshelf/core/stores/session';
import { History, Search, SearchX } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';

import { Page } from '@/components/page';
import { EmptyState, ErrorState, RowSkeletons } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { HistoryRow } from '@/features/loans/ledger-rows';

const countLine = (shown: number, total: number) =>
  shown === total
    ? `${total} finished ${total === 1 ? 'loan or request' : 'loans and requests'}`
    : `${shown} of ${total}`;

/**
 * Loan history: every finished loan and request, newest first, grouped by month, with search
 * (title or person) and the All / Lent / Borrowed / Requests filter. Rows open the loan.
 */
export default function LoanHistoryPage() {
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
  const matches = useMemo(
    () => searchHistory(history, { uid, filter, query, name: people.name }),
    [history, uid, filter, query, people]
  );
  const months = useMemo(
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

  let body: ReactNode;
  if (loading) {
    body = <RowSkeletons count={4} />;
  } else if (error) {
    body = (
      <ErrorState
        message="Couldn’t load your loans. Check your connection and try again."
        action={
          <Button variant="outline" onClick={retry}>
            Retry
          </Button>
        }
      />
    );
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
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              value={query}
              onChange={(e) => changeQuery(e.target.value)}
              placeholder="Search by title or person"
              aria-label="Search by title or person"
              className="pl-9"
            />
          </div>
          <ToggleGroup
            type="single"
            aria-label="Show loans"
            value={filter}
            onValueChange={(v) => v && changeFilter(v as HistoryFilter)}
            className="self-start"
          >
            {HISTORY_FILTERS.map((f) => (
              <ToggleGroupItem key={f.key} value={f.key}>
                {f.label}
                <span className="text-xs text-muted-foreground">{counts[f.key]}</span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
        {/* A screen reader hears the new count after typing or a filter. */}
        <p aria-live="polite" className="-mt-2 text-sm text-muted-foreground">
          {countLine(matches.length, history.length)}
        </p>

        {matches.length ? (
          <div className="flex flex-col gap-6">
            {months.map((m) => (
              <section key={m.key} className="flex flex-col gap-1">
                <h2 className="px-2 text-sm font-semibold text-muted-foreground">{m.title}</h2>
                <div className="flex flex-col">
                  {m.data.map((l) => (
                    <HistoryRow key={l.id} loan={l} uid={uid} name={people.name(l)} now={now} />
                  ))}
                </div>
              </section>
            ))}
            {matches.length > shown ? (
              <Button
                variant="outline"
                className="self-center"
                onClick={() => setShown((n) => n + HISTORY_PAGE)}
                aria-label={`Show more, ${matches.length - shown} left`}
              >
                Show more
              </Button>
            ) : null}
          </div>
        ) : query.trim() ? (
          <EmptyState
            icon={SearchX}
            title="No loans match"
            description={`Nothing in your loan history matches “${query.trim()}”.`}
            action={
              <Button variant="outline" onClick={() => changeQuery('')}>
                Clear search
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={History}
            title="Nothing here yet"
            action={
              <Button variant="outline" onClick={() => changeFilter('all')}>
                Show all
              </Button>
            }
          />
        )}
      </>
    );
  }

  return (
    <Page title="Loan history" back="/loans">
      {body}
    </Page>
  );
}
