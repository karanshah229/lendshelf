import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';

import { ListFilterBar } from './list-filter-bar';

type Key = 'all' | 'available';
const OPTIONS = [
  { key: 'all' as const, label: 'All', count: 9 },
  { key: 'available' as const, label: 'Available now', count: 4 },
];

function Harness({ onSelect }: { onSelect?: (k: Key) => void }) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Key>('all');
  return (
    <>
      <ListFilterBar<Key>
        query={query}
        onQueryChange={setQuery}
        placeholder="Search your wishlist"
        options={OPTIONS}
        selected={selected}
        onSelect={(k) => {
          setSelected(k);
          onSelect?.(k);
        }}
        filterLabel="Show wishlist books"
      />
      <output data-testid="state">{`${query}|${selected}`}</output>
    </>
  );
}

const state = () => screen.getByTestId('state').textContent;

describe('ListFilterBar', () => {
  it('names the search box by its placeholder and clears it with the button', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const box = screen.getByRole('searchbox', { name: 'Search your wishlist' });
    expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeInTheDocument();

    await user.type(box, 'dune');
    expect(state()).toBe('dune|all');

    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(state()).toBe('|all');
  });

  it('clears the search with Escape', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const box = screen.getByRole('searchbox', { name: 'Search your wishlist' });
    await user.type(box, 'asha{Escape}');
    expect(state()).toBe('|all');
  });

  it('switches chips, and picking the selected chip again keeps it on', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<Harness onSelect={onSelect} />);
    expect(screen.getByRole('radiogroup', { name: 'Show wishlist books' })).toBeInTheDocument();

    const available = screen.getByRole('radio', { name: /Available now/ });
    await user.click(available);
    expect(state()).toBe('|available');
    expect(available).toHaveAttribute('aria-checked', 'true');

    await user.click(available);
    expect(state()).toBe('|available');
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('shows no chips without options', () => {
    render(<ListFilterBar query="" onQueryChange={() => {}} placeholder="Search" />);
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
  });
});
