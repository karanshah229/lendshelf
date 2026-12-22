import {
  asBorrower,
  day,
  hoursAgo,
  loan,
  ts,
} from '@lendshelf/core/features/loans/__fixtures__/loans';
import type { NeedsYouCard } from '@lendshelf/core/features/loans/needs-you';
import type { LoanPeople } from '@lendshelf/core/features/loans/use-loan-people';
import { api } from '@lendshelf/core/lib/api';
import { platform, setPlatform } from '@lendshelf/core/platform';
import { fakePlatform } from '@lendshelf/core/platform/testing';
import type { Loan } from '@lendshelf/core/types/model';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';

import { NeedsYouList } from './needs-you-list';

const state = vi.hoisted(() => ({ cards: [] as unknown[] }));

vi.mock('@lendshelf/core/firebase', () => ({
  db: {},
  doc: vi.fn(),
  getDoc: vi.fn(async () => ({ data: () => undefined })),
}));
vi.mock('@lendshelf/core/lib/api', () => ({
  api: {
    respondToRequest: vi.fn(async () => ({ ok: true })),
    confirmReturn: vi.fn(async () => ({ ok: true })),
    markNotReturned: vi.fn(async () => ({ ok: true })),
    markReturned: vi.fn(async () => ({ ok: true })),
    cancelRequest: vi.fn(async () => ({ ok: true })),
    updateDueDate: vi.fn(async () => ({ ok: true })),
    completeProfile: vi.fn(async () => ({ ok: true })),
  },
}));
vi.mock('@lendshelf/core/features/loans/use-needs-you', () => ({
  useNeedsYou: () => ({ cards: state.cards }),
}));
vi.mock('@lendshelf/core/hooks/use-loans', () => ({
  useMyLoans: () => ({ incomingRequests: [], asOwner: [], asBorrower: [] }),
}));
vi.mock('@lendshelf/core/hooks/use-auth', () => ({
  useMyProfile: () => ({ profile: { id: 'me', name: 'Me', pickupNote: 'Indiranagar' } }),
}));
vi.mock('@lendshelf/core/features/loans/use-loan-people', () => {
  const people: LoanPeople = {
    name: (l: Loan) => (l.ownerId === 'me' ? l.borrowerName : l.ownerName) ?? 'Someone',
    phone: (l: Loan) => (l.ownerId === 'me' ? l.borrowerPhone : l.ownerPhone) ?? null,
    greetName: () => null,
    notInContacts: () => null,
    profileAlias: () => null,
    pickupNote: () => null,
  };
  return { useLoanPeople: () => people };
});

const request = loan(
  { status: 'requested', title: 'Sapiens', requestedAt: ts(hoursAgo(5)), message: 'Please!' },
  'req1'
);
const saysReturned = loan(
  { status: 'returnPending', title: 'Dune', borrowerName: 'Zoya', returnMarkedAt: ts(day(-1)) },
  'ret1'
);
const due = asBorrower({ status: 'active', title: 'Emma', dueDate: ts(day(1)) }, 'due1');

const cards: NeedsYouCard[] = [
  { kind: 'saysReturned', key: 'r', loan: saysReturned, deadline: 0 },
  { kind: 'requests', key: 'q', itemId: request.itemId, loans: [request], deadline: 1 },
  { kind: 'dueBorrowed', key: 'd', loan: due, deadline: 2 },
];

const renderList = (limit?: number) =>
  render(
    <MemoryRouter>
      <NeedsYouList limit={limit} />
    </MemoryRouter>
  );

beforeEach(() => {
  state.cards = cards;
  vi.clearAllMocks();
  setPlatform({ ...fakePlatform(), os: 'web', openUrl: vi.fn(async () => {}) });
});

describe('NeedsYouList', () => {
  it('shows the cards in order, each linking to its loan', () => {
    renderList();
    const articles = screen.getAllByRole('article');
    expect(articles).toHaveLength(3);
    expect(articles[0]).toHaveAccessibleName('Zoya says they returned Dune');
    expect(articles[1]).toHaveAccessibleName('Ravi wants Sapiens');
    expect(within(articles[1]!).getByRole('link', { name: 'Sapiens' })).toHaveAttribute(
      'href',
      '/loan/req1'
    );
    expect(articles[1]).toHaveTextContent('“Please!”');
  });

  it('caps the cards with limit', () => {
    renderList(1);
    expect(screen.getAllByRole('article')).toHaveLength(1);
  });

  it('renders nothing without cards', () => {
    state.cards = [];
    const { container } = renderList();
    expect(container).toBeEmptyDOMElement();
  });

  it('closes a says-returned loan in one click', async () => {
    const user = userEvent.setup();
    renderList();
    await user.click(screen.getByRole('button', { name: 'Got it back' }));
    await waitFor(() =>
      expect(api.confirmReturn).toHaveBeenCalledWith({ loanId: 'ret1', reason: 'returned' })
    );
  });

  it('asks before Not back yet', async () => {
    const user = userEvent.setup();
    renderList();
    await user.click(screen.getByRole('button', { name: 'Not back yet' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('Tell Zoya you haven’t got “Dune” back?');
    await user.click(within(dialog).getByRole('button', { name: 'Not back yet' }));
    await waitFor(() => expect(api.markNotReturned).toHaveBeenCalledWith({ loanId: 'ret1' }));
    expect(await screen.findByRole('dialog', { name: 'Marked as not back yet' })).toBeVisible();
  });

  it('accepts a request through the due-date dialog, then offers WhatsApp', async () => {
    const user = userEvent.setup();
    renderList();
    await user.click(screen.getByRole('button', { name: 'Accept' }));
    const dialog = await screen.findByRole('dialog', { name: 'Lend to Ravi' });
    await user.click(within(dialog).getByRole('button', { name: 'No due date' }));
    await user.click(within(dialog).getByRole('button', { name: 'Lend to Ravi' }));
    await waitFor(() =>
      expect(api.respondToRequest).toHaveBeenCalledWith({
        loanId: 'req1',
        accept: true,
        noDueDate: true,
      })
    );
    const done = await screen.findByRole('dialog', { name: 'Lent to Ravi · no due date' });
    await user.click(within(done).getByRole('button', { name: 'Tell Ravi on WhatsApp' }));
    expect(platform().openUrl).toHaveBeenCalledWith(expect.stringContaining('wa.me/919000000002'));
  });

  it('declines with a reason', async () => {
    const user = userEvent.setup();
    renderList();
    await user.click(screen.getByRole('button', { name: 'Decline' }));
    const dialog = await screen.findByRole('dialog', { name: 'Decline Ravi’s request?' });
    await user.click(within(dialog).getByRole('radio', { name: 'I’m reading it' }));
    await user.click(within(dialog).getByRole('button', { name: 'Decline' }));
    await waitFor(() =>
      expect(api.respondToRequest).toHaveBeenCalledWith({
        loanId: 'req1',
        accept: false,
        reason: 'readingIt',
      })
    );
    expect(await screen.findByRole('dialog', { name: 'Declined' })).toBeVisible();
  });

  it('asks the borrower before marking returned', async () => {
    const user = userEvent.setup();
    renderList();
    await user.click(screen.getByRole('button', { name: 'I’ve returned it' }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Yes, I’ve returned it' }));
    await waitFor(() => expect(api.markReturned).toHaveBeenCalledWith({ loanId: 'due1' }));
  });
});
