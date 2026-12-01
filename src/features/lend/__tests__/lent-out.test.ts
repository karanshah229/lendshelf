import { lentOutCopy } from '@/features/lend/lent-out';

const NOW = new Date(2026, 10, 21, 15, 30); // Sat 21 Nov 2026, 15:30 local

describe('lentOutCopy (Lend screen for a copy that is out, G13)', () => {
  it('names the borrower and the due date', () => {
    expect(
      lentOutCopy(
        { title: 'Dune', borrower: 'Zoya Khan', due: new Date(2026, 11, 12), status: 'active' },
        NOW
      )
    ).toEqual({
      title: 'Already with Zoya Khan',
      description:
        '“Dune” is out right now (back 12 Dec). If you have it, mark it returned, then lend it again.',
    });
  });

  it('says when the loan is overdue', () => {
    const { description } = lentOutCopy(
      { title: 'Dune', borrower: 'Zoya', due: new Date(2026, 10, 18), status: 'active' },
      NOW
    );
    expect(description).toContain('(overdue 3 days)');
  });

  it('says the borrower has said it is back', () => {
    expect(
      lentOutCopy(
        {
          title: 'Dune',
          borrower: 'Zoya Khan',
          due: new Date(2026, 11, 12),
          status: 'returnPending',
        },
        NOW
      )
    ).toEqual({
      title: 'Already with Zoya Khan',
      description:
        'Zoya says “Dune” is back. If you have it, mark it returned, then lend it again.',
    });
  });

  it('falls back to "Already lent out" while the loan is loading', () => {
    expect(lentOutCopy({ title: 'Dune', borrower: null, due: null, status: null }, NOW)).toEqual({
      title: 'Already lent out',
      description: '“Dune” is out right now. If you have it, mark it returned, then lend it again.',
    });
    expect(
      lentOutCopy({ title: 'Dune', borrower: '  ', due: null, status: 'returnPending' }, NOW).title
    ).toBe('Already lent out');
  });
});
