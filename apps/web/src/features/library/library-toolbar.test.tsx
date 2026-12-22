import type { LibraryCounts } from '@lendshelf/core/features/library/filter';
import type { Shelf, WithId } from '@lendshelf/core/types/model';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';

import { LibraryToolbar, type LibraryToolbarProps } from './library-toolbar';

const shelf = (id: string, name: string, isPublic = true) =>
  ({ id, name, isPublic, ownerId: 'me', sortOrder: 0 }) as unknown as WithId<Shelf>;

const counts: LibraryCounts = {
  all: 5,
  lent: 2,
  notLending: 1,
  hidden: 0,
  byShelf: { main: 4, kids: 1 },
};

function setup(overrides: Partial<LibraryToolbarProps> = {}) {
  const props: LibraryToolbarProps = {
    shelves: [shelf('main', 'Main shelf'), shelf('kids', 'Kids', false)],
    shelfId: 'all',
    onShelfChange: vi.fn(),
    totalCount: 5,
    counts,
    filter: 'all',
    onFilterChange: vi.fn(),
    query: '',
    onQueryChange: vi.fn(),
    view: 'grid',
    onViewChange: vi.fn(),
    ...overrides,
  };
  render(
    <MemoryRouter>
      <LibraryToolbar {...props} />
    </MemoryRouter>
  );
  return props;
}

describe('LibraryToolbar', () => {
  it('shows collections with counts, marks the chosen one and names private ones', () => {
    setup({ shelfId: 'kids' });
    const collections = within(screen.getByRole('group', { name: 'Collections' }));
    expect(collections.getByRole('button', { name: /^All/ })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    expect(
      within(screen.getByRole('group', { name: 'Show' })).getByRole('button', { name: 'All' })
    ).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Kids, private, 1' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByRole('link', { name: 'Manage collections' })).toHaveAttribute(
      'href',
      '/shelves'
    );
  });

  it('changes collection, filter and view', async () => {
    const user = userEvent.setup();
    const props = setup();
    await user.click(screen.getByRole('button', { name: 'Main shelf, 4' }));
    expect(props.onShelfChange).toHaveBeenCalledWith('main');
    await user.click(screen.getByRole('button', { name: /^Out/ }));
    expect(props.onFilterChange).toHaveBeenCalledWith('lent');
    await user.click(screen.getByRole('radio', { name: 'List view' }));
    expect(props.onViewChange).toHaveBeenCalledWith('list');
  });

  it('types and clears the search', async () => {
    const user = userEvent.setup();
    const props = setup({ query: 'du' });
    await user.type(screen.getByRole('searchbox', { name: 'Search your books' }), 'n');
    expect(props.onQueryChange).toHaveBeenLastCalledWith('dun');
    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(props.onQueryChange).toHaveBeenLastCalledWith('');
  });
});
