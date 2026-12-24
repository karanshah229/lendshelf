import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';

import { resetBackClose, setNavigationProbe } from './back-close';

const marker = () =>
  (window.history.state as Record<string, unknown> | null)?.lendshelfDialogs as
    string[] | undefined;

function Uncontrolled() {
  return (
    <Dialog>
      <DialogTrigger>Open</DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>Hello</DialogTitle>
      </DialogContent>
    </Dialog>
  );
}

function Controlled({ onNavigate }: { onNavigate?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open sheet
      </button>
      <span>{open ? 'sheet is open' : 'sheet is closed'}</span>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent aria-describedby={undefined}>
          <SheetTitle>Sheet</SheetTitle>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onNavigate?.();
            }}
          >
            See all
          </button>
        </SheetContent>
      </Sheet>
    </>
  );
}

describe('Back closes dialogs', () => {
  beforeEach(() => {
    window.history.replaceState({ idx: 3, key: 'page' }, '');
  });
  afterEach(() => {
    resetBackClose();
    setNavigationProbe(() => false);
    vi.restoreAllMocks();
  });

  it('adds a history entry for the same page while open, keeping the router state', async () => {
    const user = userEvent.setup();
    render(<Uncontrolled />);
    await user.click(screen.getByRole('button', { name: 'Open' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(marker()).toHaveLength(1);
    expect(window.history.state).toMatchObject({ idx: 3, key: 'page' });
  });

  it('closes on Back (popstate onto the entry below)', async () => {
    const user = userEvent.setup();
    render(<Uncontrolled />);
    await user.click(screen.getByRole('button', { name: 'Open' }));
    act(() => {
      window.history.replaceState({ idx: 3, key: 'page' }, '');
      window.dispatchEvent(new PopStateEvent('popstate', { state: { idx: 3, key: 'page' } }));
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('removes its entry when closed another way (Esc)', async () => {
    const go = vi.spyOn(window.history, 'go').mockImplementation(() => {});
    const user = userEvent.setup();
    render(<Uncontrolled />);
    await user.click(screen.getByRole('button', { name: 'Open' }));
    await user.keyboard('{Escape}');
    await waitFor(() => expect(go).toHaveBeenCalledWith(-1));
  });

  it('works for controlled sheets too', async () => {
    const user = userEvent.setup();
    render(<Controlled />);
    await user.click(screen.getByRole('button', { name: 'Open sheet' }));
    expect(screen.getByText('sheet is open')).toBeInTheDocument();
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate', { state: { idx: 3, key: 'page' } }));
    });
    await waitFor(() => expect(screen.getByText('sheet is closed')).toBeInTheDocument());
  });

  it('leaves history alone when the dialog opened another page', async () => {
    const go = vi.spyOn(window.history, 'go').mockImplementation(() => {});
    setNavigationProbe(() => true);
    const user = userEvent.setup();
    render(<Controlled />);
    await user.click(screen.getByRole('button', { name: 'Open sheet' }));
    await user.click(screen.getByRole('button', { name: 'See all' }));
    await new Promise((r) => setTimeout(r, 20));
    expect(go).not.toHaveBeenCalled();
  });

  it('leaves history alone when a page change already replaced its entry', async () => {
    const go = vi.spyOn(window.history, 'go').mockImplementation(() => {});
    const user = userEvent.setup();
    render(<Controlled onNavigate={() => window.history.pushState({ idx: 4, key: 'next' }, '')} />);
    await user.click(screen.getByRole('button', { name: 'Open sheet' }));
    await user.click(screen.getByRole('button', { name: 'See all' }));
    await new Promise((r) => setTimeout(r, 20));
    expect(go).not.toHaveBeenCalled();
  });

  it('skips an entry left behind by a dialog that is gone', () => {
    const go = vi.spyOn(window.history, 'go').mockImplementation(() => {});
    act(() => {
      window.dispatchEvent(
        new PopStateEvent('popstate', { state: { idx: 3, lendshelfDialogs: ['gone-1'] } })
      );
    });
    expect(go).toHaveBeenCalledWith(-1);
  });
});
