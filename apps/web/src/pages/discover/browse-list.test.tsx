import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';

import BrowseListPage from './browse-list';

const NAMES: Record<string, string> = { asha: 'Asha Rao', ravi: 'Ravi Menon' };

const book = (id: string, title: string, ownerId: string, authors = ['Someone']) => ({
  id,
  title,
  authors,
  ownerId,
  workId: `w-${id}`,
  coverUrl: null,
  visibility: 'lendable',
  loanState: 'available',
  dueDate: null,
});

const state = vi.hoisted(() => ({ lists: {} as Record<string, unknown> }));

// The real hooks open Firestore listeners; the page only needs their results.
vi.mock('@lendshelf/core/features/discover/use-browse-lists', () => ({
  useBrowseLists: () => state.lists,
  useAskTarget: () => ({ target: null, ask: vi.fn(), close: vi.fn() }),
}));
vi.mock('@/features/copy/ask-dialog', () => ({ AskDialog: () => null }));

function renderList(list: string) {
  render(
    <MemoryRouter initialEntries={[`/browse/${list}`]}>
      <Routes>
        <Route path="/browse/:list" element={<BrowseListPage />} />
        <Route path="/search" element={<p>Browse page</p>} />
      </Routes>
    </MemoryRouter>
  );
  return userEvent.setup();
}

beforeEach(() => {
  const available = [
    book('1', 'Dune', 'asha', ['Frank Herbert']),
    book('2', 'Emma', 'asha', ['Jane Austen']),
    book('3', 'Ulysses', 'ravi', ['James Joyce']),
  ];
  state.lists = {
    loading: false,
    error: null,
    retry: vi.fn(),
    items: available,
    available,
    fresh: [],
    popular: [],
    requestedItemIds: new Set(),
    borrowedItemIds: new Set(),
    nameOf: (uid: string) => NAMES[uid] ?? 'Someone',
  };
});

const covers = () => within(screen.getByRole('list')).getAllByRole('link');

describe('Browse list page', () => {
  it('shows the count line and every book with an Ask button', () => {
    renderList('available');
    expect(screen.getByRole('heading', { level: 1, name: 'Available now' })).toBeInTheDocument();
    expect(screen.getByText('3 books you can ask for now')).toBeInTheDocument();
    expect(covers()).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Ask Asha Rao for Dune' })).toBeInTheDocument();
  });

  it('filters by friend and by search, and Show all resets both', async () => {
    const user = renderList('available');
    await user.click(screen.getByRole('radio', { name: /Ravi/ }));
    expect(covers()).toHaveLength(1);
    expect(screen.getByText('1 of 3')).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: /All/ }));
    await user.type(
      screen.getByRole('searchbox', { name: 'Search by title, author or friend' }),
      'austen'
    );
    expect(covers()).toHaveLength(1);
    expect(covers()[0]).toHaveAccessibleName(/Emma/);

    await user.clear(screen.getByRole('searchbox'));
    await user.type(screen.getByRole('searchbox'), 'zzz');
    expect(screen.getByText('No books match')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show all' }));
    expect(covers()).toHaveLength(3);
  });

  it('shows the list’s own empty state', () => {
    renderList('new');
    expect(screen.getByText('Nothing new this week')).toBeInTheDocument();
  });

  it('sends an unknown list back to Browse', () => {
    renderList('nope');
    expect(screen.getByText('Browse page')).toBeInTheDocument();
  });
});
