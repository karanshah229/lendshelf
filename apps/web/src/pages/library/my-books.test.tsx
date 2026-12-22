import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';

import MyBooksPage from './my-books';

const items = vi.hoisted(() => ({ list: [] as unknown[] }));
const shelves = vi.hoisted(() => ({ list: [] as unknown[] }));

vi.mock('@lendshelf/core/hooks/use-items', () => ({
  useMyItems: () => ({ items: items.list, loading: false, error: null, retry: vi.fn() }),
}));
vi.mock('@lendshelf/core/hooks/use-shelves', () => ({
  useMyShelves: () => ({ shelves: shelves.list, loading: false, error: null }),
}));
vi.mock('@lendshelf/core/hooks/use-links', () => ({ useLinks: () => ({ links: [] }) }));

const book = (id: string, shelfId: string, extra: Record<string, unknown> = {}) => ({
  id,
  title: `Book ${id}`,
  authors: ['An Author'],
  shelfId,
  workId: `w${id}`,
  coverUrl: null,
  visibility: 'lendable',
  loanState: 'available',
  dueDate: null,
  ...extra,
});

function renderAt(url: string) {
  const router = createMemoryRouter([{ path: '/my-books', element: <MyBooksPage /> }], {
    initialEntries: [url],
  });
  render(<RouterProvider router={router} />);
  return router;
}

describe('My books', () => {
  beforeEach(() => {
    shelves.list = [
      { id: 'main', name: 'Main shelf', isPublic: true },
      { id: 'kids', name: 'Kids', isPublic: false },
      { id: 'empty', name: 'Poetry', isPublic: true },
    ];
    items.list = [
      ...Array.from({ length: 8 }, (_, i) => book(`m${i}`, 'main')),
      book('k1', 'kids', { visibility: 'hidden' }),
    ];
  });

  it('shows each collection as a headed section with a count, a capped preview and See all', () => {
    renderAt('/my-books');
    const main = screen.getByRole('region', { name: /Main shelf/ });
    expect(within(main).getAllByRole('link', { name: /^Book m/ })).toHaveLength(6);
    expect(within(main).getByRole('link', { name: 'See all' })).toHaveAttribute(
      'href',
      '/my-books?shelf=main'
    );
    expect(within(screen.getByRole('region', { name: /Kids/ })).getByText('Private')).toBeVisible();
    const poetry = screen.getByRole('region', { name: /Poetry/ });
    expect(within(poetry).getByText('This collection is empty')).toBeInTheDocument();
    expect(within(poetry).getByRole('link', { name: 'Add a book here' })).toHaveAttribute(
      'href',
      '/add?shelfId=empty'
    );
  });

  it('shows the whole collection with See all, and filters into the URL', async () => {
    const user = userEvent.setup();
    const router = renderAt('/my-books?shelf=main');
    expect(screen.getByRole('heading', { level: 1, name: 'Main shelf' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /^Book m/ })).toHaveLength(8);

    await user.click(screen.getByRole('button', { name: /^Hidden/ }));
    expect(router.state.location.search).toBe('?shelf=main&filter=hidden');
    expect(screen.getByText('No hidden books')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Show all' }));
    expect(router.state.location.search).toBe('?shelf=main');
  });

  it('searches across collections and says when nothing matches', async () => {
    const user = userEvent.setup();
    renderAt('/my-books?q=k1');
    expect(screen.getByRole('link', { name: 'Book k1, Hidden' })).toBeInTheDocument();
    await user.clear(screen.getByRole('searchbox', { name: 'Search your books' }));
    await user.type(screen.getByRole('searchbox', { name: 'Search your books' }), 'zzz');
    expect(screen.getByText('No matches')).toBeInTheDocument();
    expect(screen.getByText('Nothing in your books matches “zzz”.')).toBeInTheDocument();
  });

  it('welcomes a first-time user', () => {
    items.list = [];
    renderAt('/my-books');
    expect(screen.getByRole('heading', { name: 'Scan your shelf' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Search for a book' })).toHaveAttribute(
      'href',
      '/add?mode=search'
    );
  });
});
