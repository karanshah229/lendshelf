import type { Borrower } from '@lendshelf/core/features/lend/borrowers';
import { setPlatform } from '@lendshelf/core/platform';
import { fakePlatform } from '@lendshelf/core/platform/testing';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MemoryRouter } from 'react-router';

import { BorrowerPicker } from './borrower-picker';

vi.mock('@lendshelf/core/hooks/use-links', () => ({
  useLinks: () => ({
    links: [{ ownerId: 'asha', ownerPhone: '+919845000001', displayName: 'Asha Rao' }],
    loading: false,
    error: null,
  }),
}));

function Harness({ onChange }: { onChange(b: Borrower | null): void }) {
  const [value, setValue] = useState<Borrower | null>(null);
  return (
    <MemoryRouter>
      <BorrowerPicker
        value={value}
        onChange={(b) => {
          setValue(b);
          onChange(b);
        }}
      />
    </MemoryRouter>
  );
}

beforeEach(() => {
  const base = fakePlatform();
  setPlatform({
    ...base,
    os: 'web',
    contacts: {
      ...base.contacts,
      read: async () => [
        { name: 'Kabir', phone: '+919845000002' },
        { name: 'Asha Rao', phone: '+919845000001' },
      ],
    },
  });
});

describe('BorrowerPicker', () => {
  it('lists people on LendShelf and saved numbers, without repeating app users', async () => {
    render(<Harness onChange={() => {}} />);
    expect(await screen.findByRole('group', { name: 'Saved numbers' })).toBeInTheDocument();
    const onApp = screen.getByRole('group', { name: 'On LendShelf' });
    expect(onApp).toHaveTextContent('Asha Rao');
    expect(screen.getByRole('group', { name: 'Saved numbers' })).not.toHaveTextContent('Asha');
    expect(screen.getByRole('button', { name: /Kabir/ })).toBeInTheDocument();
  });

  it('filters by the search box and picks a person', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<Harness onChange={onChange} />);
    await screen.findByRole('button', { name: /Kabir/ });
    await user.type(screen.getByRole('searchbox', { name: 'Search people' }), 'kab');
    expect(screen.queryByRole('group', { name: 'On LendShelf' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Kabir/ }));
    expect(onChange).toHaveBeenCalledWith({ name: 'Kabir', phone: '+919845000002', uid: null });
    expect(screen.getByRole('button', { name: 'Change borrower (Kabir)' })).toBeInTheDocument();
  });

  it('says when nobody matches', async () => {
    const user = userEvent.setup();
    render(<Harness onChange={() => {}} />);
    await screen.findByRole('button', { name: /Kabir/ });
    await user.type(screen.getByRole('searchbox'), 'Zoya');
    expect(screen.getByRole('status')).toHaveTextContent('Nobody matches');
    expect(screen.getByRole('button', { name: /Someone else: “Zoya”/ })).toBeInTheDocument();
  });

  it('checks a typed-in person before using them', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<Harness onChange={onChange} />);
    await user.type(screen.getByRole('searchbox'), 'Zoya');
    await user.click(screen.getByRole('button', { name: /Someone else/ }));

    const name = screen.getByLabelText('Name');
    expect(name).toHaveValue('Zoya');
    await user.type(screen.getByLabelText('Phone number (optional)'), '123');
    await user.click(screen.getByRole('button', { name: 'Use this person' }));
    expect(await screen.findByText(/That number doesn’t look right/)).toBeInTheDocument();
    expect(screen.getByLabelText('Phone number (optional)')).toHaveAttribute(
      'aria-invalid',
      'true'
    );
    expect(onChange).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText('Phone number (optional)'));
    await user.type(screen.getByLabelText('Phone number (optional)'), '98450 12345');
    await user.click(screen.getByRole('button', { name: 'Use this person' }));
    await waitFor(() =>
      expect(onChange).toHaveBeenCalledWith({ name: 'Zoya', phone: '+919845012345', uid: null })
    );
  });

  it('needs a name for someone else', async () => {
    const user = userEvent.setup();
    render(<Harness onChange={() => {}} />);
    await user.click(screen.getByRole('button', { name: /Someone else/ }));
    await user.click(screen.getByRole('button', { name: 'Use this person' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter their name.');
    await user.click(screen.getByRole('button', { name: 'Back to the list' }));
    expect(screen.getByRole('searchbox')).toBeInTheDocument();
  });
});
