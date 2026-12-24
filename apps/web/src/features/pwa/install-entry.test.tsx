import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { firePrompt, pretend, UA } from '@/test/pwa';

import { InstallBanner, InstallSection } from './install-entry';
import { listenForInstall, resetInstallState } from './use-install';

const renderIn = (ui: React.ReactNode) => render(<MemoryRouter>{ui}</MemoryRouter>);

beforeAll(() => listenForInstall());
beforeEach(() => window.localStorage.clear());
afterEach(() => {
  act(() => resetInstallState());
  vi.restoreAllMocks();
});

describe('Me › Install app', () => {
  it('shows the iPhone Share steps, with the second sign-in note', async () => {
    pretend({ userAgent: UA.iphoneSafari, touch: 5 });
    const user = userEvent.setup();
    renderIn(<InstallSection />);
    expect(screen.getByRole('heading', { name: 'App' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Install app/ }));
    const dialog = screen.getByRole('dialog', { name: 'Install LendShelf' });
    expect(dialog).toHaveTextContent('Share');
    expect(dialog).toHaveTextContent('Add to Home Screen');
    expect(dialog).toHaveTextContent('Open as Web App');
    expect(dialog).toHaveTextContent('sign in once more');
  });

  it('gives Chrome-on-iPhone users the address bar Share button', async () => {
    pretend({ userAgent: UA.iphoneChrome, touch: 5 });
    const user = userEvent.setup();
    renderIn(<InstallSection />);
    await user.click(screen.getByRole('button', { name: /Install app/ }));
    expect(screen.getByRole('dialog')).toHaveTextContent('address bar');
  });

  it('opens Chrome’s prompt on Android when there is one', async () => {
    pretend({ userAgent: UA.androidChrome, touch: 5 });
    const user = userEvent.setup();
    renderIn(<InstallSection />);
    let event!: ReturnType<typeof firePrompt>;
    act(() => {
      event = firePrompt();
    });
    await user.click(screen.getByRole('button', { name: /Install app/ }));
    expect(event.prompt).toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the browser menu steps on Android without a prompt (Firefox)', async () => {
    pretend({ userAgent: UA.androidFirefox, touch: 5 });
    const user = userEvent.setup();
    renderIn(<InstallSection />);
    await user.click(screen.getByRole('button', { name: /Install app/ }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Add to Home screen');
    expect(dialog).toHaveTextContent('You stay signed in');
  });

  it('is hidden once installed, and on a computer without a prompt', () => {
    pretend({ userAgent: UA.androidChrome, touch: 5, standalone: true });
    const { unmount } = renderIn(<InstallSection />);
    expect(screen.queryByRole('button', { name: /Install app/ })).not.toBeInTheDocument();
    unmount();
    pretend({ userAgent: UA.macSafari });
    renderIn(<InstallSection />);
    expect(screen.queryByRole('button', { name: /Install app/ })).not.toBeInTheDocument();
  });
});

describe('Home install banner', () => {
  it('shows on phones and stays closed for 30 days after Not now', async () => {
    pretend({ userAgent: UA.iphoneSafari, touch: 5 });
    const user = userEvent.setup();
    const { unmount } = renderIn(<InstallBanner />);
    expect(screen.getByRole('heading', { name: 'Install LendShelf' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Not now' }));
    expect(screen.queryByRole('heading', { name: 'Install LendShelf' })).not.toBeInTheDocument();
    unmount();

    renderIn(<InstallBanner />);
    expect(screen.queryByRole('heading', { name: 'Install LendShelf' })).not.toBeInTheDocument();

    const day = 24 * 60 * 60 * 1000;
    window.localStorage.setItem(
      'lendshelf.installBannerDismissedAt',
      String(Date.now() - 31 * day)
    );
    renderIn(<InstallBanner />);
    expect(screen.getByRole('heading', { name: 'Install LendShelf' })).toBeInTheDocument();
  });

  it('opens the steps from Install', async () => {
    pretend({ userAgent: UA.androidChrome, touch: 5 });
    const user = userEvent.setup();
    renderIn(<InstallBanner />);
    await user.click(screen.getByRole('button', { name: 'Install' }));
    expect(screen.getByRole('dialog', { name: 'Install LendShelf' })).toBeInTheDocument();
  });

  it('never shows on a computer unless Chrome offers to install', () => {
    pretend({ userAgent: UA.desktopChrome });
    renderIn(<InstallBanner />);
    expect(screen.queryByRole('heading', { name: 'Install LendShelf' })).not.toBeInTheDocument();
    act(() => {
      firePrompt();
    });
    expect(screen.getByRole('heading', { name: 'Install LendShelf' })).toBeInTheDocument();
  });

  it('does not show in an in-app browser', () => {
    pretend({ userAgent: UA.iphoneInstagram, touch: 5 });
    renderIn(<InstallBanner />);
    expect(screen.queryByRole('heading', { name: 'Install LendShelf' })).not.toBeInTheDocument();
  });
});
