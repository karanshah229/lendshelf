import { asBorrower, day, loan, NOW, ts } from '@/features/loans/__fixtures__/loans';
import { bucketLoans } from '@/features/loans/buckets';
import {
  groupHistoryByMonth,
  historyCounts,
  historyMonthTitle,
  searchHistory,
} from '@/features/loans/history';
import type { Loan } from '@/types/model';

const name = (l: Loan) => (l.ownerId === 'me' ? l.borrowerName : l.ownerName);

function sample() {
  const owner = [
    loan({ status: 'returned', title: 'Sapiens', returnedAt: ts(day(-1)) }, 'lent-sapiens'),
    loan(
      { status: 'declined', title: 'The Hobbit', borrowerName: 'Zoya', updatedAt: ts(day(-2)) },
      'req-hobbit'
    ),
    loan(
      { status: 'cancelled', closedReason: 'notCollected', title: 'Dune', updatedAt: ts(day(-40)) },
      'lent-dune'
    ),
  ];
  const borrower = [
    asBorrower({ status: 'returned', title: 'Atomic Habits', returnedAt: ts(day(-3)) }, 'bor-ah'),
    asBorrower({ status: 'expired', title: 'Sapiens', updatedAt: ts(day(-70)) }, 'req-sapiens'),
  ];
  return bucketLoans('me', owner, borrower).history;
}

describe('historyCounts', () => {
  it('counts each chip', () => {
    expect(historyCounts(sample(), 'me')).toEqual({ all: 5, lent: 2, borrowed: 1, requests: 2 });
  });
});

describe('searchHistory', () => {
  it('filters by chip and keeps newest first', () => {
    const ids = (filter: 'all' | 'lent' | 'borrowed' | 'requests') =>
      searchHistory(sample(), { uid: 'me', filter, query: '', name }).map((l) => l.id);
    expect(ids('all')).toEqual([
      'lent-sapiens',
      'req-hobbit',
      'bor-ah',
      'lent-dune',
      'req-sapiens',
    ]);
    expect(ids('lent')).toEqual(['lent-sapiens', 'lent-dune']);
    expect(ids('borrowed')).toEqual(['bor-ah']);
    expect(ids('requests')).toEqual(['req-hobbit', 'req-sapiens']);
  });

  it('matches the title or the other person, in date order not score order', () => {
    const search = (query: string, filter: 'all' | 'requests' = 'all') =>
      searchHistory(sample(), { uid: 'me', filter, query, name }).map((l) => l.id);
    expect(search('sapiens')).toEqual(['lent-sapiens', 'req-sapiens']);
    expect(search('zoya')).toEqual(['req-hobbit']);
    expect(search('asha')).toEqual(['bor-ah', 'req-sapiens']);
    expect(search('sapiens', 'requests')).toEqual(['req-sapiens']);
    expect(search('nothing like it')).toEqual([]);
  });
});

describe('groupHistoryByMonth', () => {
  it('titles the current month "This month" and others with month and year', () => {
    expect(historyMonthTitle(new Date(2026, 10, 2), NOW)).toBe('This month');
    expect(historyMonthTitle(new Date(2026, 9, 31), NOW)).toBe('October 2026');
    expect(historyMonthTitle(new Date(2025, 10, 15), NOW)).toBe('November 2025');
  });

  it('groups newest month first, rows kept in order, undated last', () => {
    const undated = loan(
      { status: 'declined', updatedAt: { toMillis: () => 0 } as Loan['updatedAt'] },
      'undated'
    );
    const groups = groupHistoryByMonth([...sample(), undated], NOW);
    expect(groups.map((g) => [g.title, g.data.map((l) => l.id)])).toEqual([
      ['This month', ['lent-sapiens', 'req-hobbit', 'bor-ah']],
      ['October 2026', ['lent-dune']],
      ['September 2026', ['req-sapiens']],
      ['Earlier', ['undated']],
    ]);
  });
});
