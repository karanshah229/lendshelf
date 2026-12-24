import { render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';

import AddPage from './add';

const mocks = vi.hoisted(() => ({
  runIsbnLookup: vi.fn(),
  resolveBook: vi.fn(),
  search: vi.fn(),
}));

vi.mock('@lendshelf/core/firebase', () => ({}));
vi.mock('@lendshelf/core/hooks/use-auth', () => ({ useUid: () => 'me' }));
vi.mock('@lendshelf/core/hooks/use-items', () => ({ useMyItems: () => ({ items: [] }) }));
vi.mock('@lendshelf/core/hooks/use-watches', () => ({ useWatches: () => ({ wishlist: [] }) }));
vi.mock('@lendshelf/core/features/add/lookup', () => ({ runIsbnLookup: mocks.runIsbnLookup }));
vi.mock('@lendshelf/core/lib/api', () => ({
  api: { resolveBook: mocks.resolveBook, lookupBook: vi.fn(), confirmWebBook: vi.fn() },
}));
vi.mock('@lendshelf/core/features/add/use-ol-search', () => ({
  useOlSearch: (text: string) => {
    mocks.search(text);
    return { query: text.trim(), results: [], loading: false, error: null, retry: vi.fn() };
  },
}));
// The review step has its own tests; here it only shows what it was given.
vi.mock('@/features/add/confirm-step', () => ({
  ConfirmStep: ({ candidates }: { candidates: { key: string; title: string }[] }) => (
    <ul aria-label="Review">
      {candidates.map((c) => (
        <li key={c.key}>{c.title}</li>
      ))}
    </ul>
  ),
}));

const candidate = (key: string, title: string) => ({
  key,
  workId: `w-${key}`,
  title,
  authors: ['Frank Herbert'],
  coverUrl: null,
  isCustom: false,
  isbn: key,
  language: 'en',
});

const resolved = (title: string) => ({
  workId: 'w1',
  work: { title, authors: ['Roald Dahl'], coverUrl: null, isCustom: false },
  edition: { isbn: null, coverUrl: null, language: 'en', publisher: null, publishYear: null },
});

function renderAt(url: string) {
  const router = createMemoryRouter(
    [
      { path: '/add', element: <AddPage /> },
      { path: '/my-books', element: <p>My books</p> },
    ],
    { initialEntries: [url] }
  );
  render(<RouterProvider router={router} />);
  return router;
}

describe('Add page: shared from another app', () => {
  beforeEach(() => {
    mocks.runIsbnLookup.mockReset();
    mocks.resolveBook.mockReset();
    mocks.search.mockReset();
  });

  it('looks up a shared ISBN and goes to review, then drops the share params', async () => {
    mocks.runIsbnLookup.mockResolvedValue({
      result: { kind: 'found', candidate: candidate('9780441013593', 'Dune') },
    });
    const router = renderAt(
      `/add?shelfId=s1&text=${encodeURIComponent('Dune ISBN 978-0-441-01359-3')}`
    );
    expect(await screen.findByRole('heading', { level: 1, name: 'Add this book' })).toBeVisible();
    expect(screen.getByRole('list', { name: 'Review' })).toHaveTextContent('Dune');
    expect(mocks.runIsbnLookup.mock.calls[0]?.[0]).toBe('9780441013593');
    expect(router.state.location.search).toBe('?shelfId=s1');
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('opens a shared Open Library work', async () => {
    mocks.resolveBook.mockResolvedValue(resolved('Fantastic Mr Fox'));
    const router = renderAt(
      `/add?url=${encodeURIComponent('https://openlibrary.org/works/OL45804W/Fantastic_Mr_Fox')}`
    );
    expect(await screen.findByRole('list', { name: 'Review' })).toHaveTextContent(
      'Fantastic Mr Fox'
    );
    expect(mocks.resolveBook).toHaveBeenCalledWith({ olWorkKey: 'OL45804W' });
    expect(router.state.location.search).toBe('');
  });

  it('opens a shared Google Books volume', async () => {
    mocks.resolveBook.mockResolvedValue(resolved('Dune'));
    renderAt(`/add?url=${encodeURIComponent('https://books.google.com/books?id=B1hSG45JCX4C')}`);
    await waitFor(() =>
      expect(mocks.resolveBook).toHaveBeenCalledWith({ gbVolumeId: 'B1hSG45JCX4C' })
    );
    expect(await screen.findByRole('list', { name: 'Review' })).toHaveTextContent('Dune');
  });

  it('searches a shared title on the Search tab', async () => {
    const router = renderAt(
      `/add?mode=scan&title=${encodeURIComponent('Piranesi | Open Library')}&url=${encodeURIComponent('https://example.com/p')}`
    );
    expect(screen.getByRole('searchbox', { name: 'Search for a book' })).toHaveValue('Piranesi');
    expect(screen.getByRole('tab', { name: 'Search' })).toHaveAttribute('aria-selected', 'true');
    expect(mocks.search).toHaveBeenCalledWith('Piranesi');
    await waitFor(() => expect(router.state.location.search).toBe('?mode=scan'));
    expect(mocks.runIsbnLookup).not.toHaveBeenCalled();
    expect(mocks.resolveBook).not.toHaveBeenCalled();
  });

  it('does nothing special without share params', () => {
    const router = renderAt('/add?mode=scan&source=shortcut');
    expect(screen.getByRole('tab', { name: 'Scan' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('searchbox', { name: 'Search for a book' })).toHaveValue('');
    expect(router.state.location.search).toBe('?mode=scan&source=shortcut');
  });
});
