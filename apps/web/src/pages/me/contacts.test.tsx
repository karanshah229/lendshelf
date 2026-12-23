import type { AuthUser } from '@lendshelf/core/firebase';
import { syncContactsNow, type SyncOutcome } from '@lendshelf/core/lib/sync-contacts';
import { isOnboarded, useContactsStore } from '@lendshelf/core/stores/contacts';
import { useSessionStore } from '@lendshelf/core/stores/session';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';

import ContactsPage from './contacts';

vi.mock('@lendshelf/core/lib/sync-contacts', () => ({ syncContactsNow: vi.fn() }));
vi.mock('@lendshelf/core/hooks/use-links', () => ({
  useLinks: () => ({ links: [], loading: false, error: null }),
}));
vi.mock('@lendshelf/core/hooks/use-items', () => ({
  useNetworkItems: () => ({ items: [], loading: false, error: null, retry: () => {} }),
}));

const sync = vi.mocked(syncContactsNow);

const synced = (
  links: { ownerId: string; ownerPhone: string; name: string | null }[],
  skippedRemovals = 0
): SyncOutcome => ({
  status: 'synced',
  links,
  scanned: links.length,
  truncated: false,
  skippedRemovals,
  newLinks: [],
});

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/contacts']}>
      <Routes>
        <Route path="/contacts" element={<ContactsPage />} />
        <Route path="/" element={<p>Home page</p>} />
        <Route path="/me" element={<p>Me page</p>} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  sync.mockReset();
  useSessionStore.setState({ user: { uid: 'u1', phoneNumber: '+919876543210' } as AuthUser });
  useContactsStore.setState({ onboarded: {}, lastSyncedAt: null, syncing: false });
  useContactsStore.getState().setCurrentUid('u1');
});

const onboarded = () => isOnboarded(useContactsStore.getState().onboarded, 'u1');

describe('Find your people (sign-in step 5)', () => {
  it('shows the step and lets the user skip it into the app', async () => {
    const user = userEvent.setup();
    renderPage();
    expect(screen.getByRole('heading', { name: 'Find your people' })).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Step 5 of 5' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Your contacts' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Skip for now' }));
    expect(onboarded()).toBe(true);
    expect(screen.getByText('Home page')).toBeInTheDocument();
  });

  it('asks for a contact first when none were added, and offers Continue without', async () => {
    sync.mockResolvedValue({ status: 'skipped' });
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole('button', { name: 'Check my contacts' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Add a contact first.');
    await user.click(screen.getByRole('button', { name: 'Continue without' }));
    expect(onboarded()).toBe(true);
  });

  it('shows the people found, and Continue finishes the step', async () => {
    sync.mockResolvedValue(
      synced([
        { ownerId: 'a', ownerPhone: '+919800000001', name: 'Asha Rao' },
        { ownerId: 'b', ownerPhone: '+919800000002', name: 'Ravi Menon' },
      ])
    );
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole('button', { name: 'Check my contacts' }));
    expect(
      await screen.findByRole('heading', { name: 'Found 2 people you know' })
    ).toBeInTheDocument();
    expect(screen.getByText('Asha Rao · Ravi Menon')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Invite more friends' })).toBeInTheDocument();
    expect(onboarded()).toBe(false);

    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(onboarded()).toBe(true);
    expect(screen.getByText('Home page')).toBeInTheDocument();
  });

  it('offers the invite when nobody was found', async () => {
    sync.mockResolvedValue(synced([]));
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole('button', { name: 'Check my contacts' }));
    expect(
      await screen.findByRole('heading', { name: 'None of your contacts are on LendShelf yet' })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Invite friends on WhatsApp' })).toBeInTheDocument();
  });

  it('asks before removing people when the contacts look incomplete', async () => {
    sync.mockResolvedValue(
      synced([{ ownerId: 'a', ownerPhone: '+919800000001', name: 'Asha' }], 3)
    );
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole('button', { name: 'Check my contacts' }));
    expect(
      await screen.findByRole('alertdialog', { name: 'Your contacts look incomplete' })
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Keep everyone' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(sync).toHaveBeenCalledTimes(1);
  });

  it('shows the sync error with Retry', async () => {
    sync.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'functions/internal' }));
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole('button', { name: 'Check my contacts' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t check your contacts.');
    sync.mockResolvedValue(synced([]));
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(sync).toHaveBeenCalledTimes(2);
  });
});

describe('Contacts (from Me)', () => {
  beforeEach(() => useContactsStore.getState().markOnboarded('u1'));

  it('has no step bar, a Back button to Me, Sync now and Invite friends', async () => {
    const user = userEvent.setup();
    renderPage();
    expect(screen.getByRole('heading', { name: 'Contacts' })).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sync now' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Invite friends' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByText('Me page')).toBeInTheDocument();
  });

  it('keeps showing the contacts form after a sync', async () => {
    useContactsStore.setState({ lastSyncedAt: Date.now(), linkCount: 1 });
    sync.mockResolvedValue(synced([{ ownerId: 'a', ownerPhone: '+919800000001', name: 'Asha' }]));
    const user = userEvent.setup();
    renderPage();
    expect(screen.getByText('1 person on LendShelf')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Sync now' }));
    expect(screen.getByRole('heading', { name: 'Your contacts' })).toBeInTheDocument();
    expect(onboarded()).toBe(true);
  });
});
