import type { Shelf, WithId } from '@lendshelf/core/types/model';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { DeleteShelfDialog, ShelfFormDialog } from './shelf-dialogs';

// Radix's Switch measures itself; jsdom has no ResizeObserver.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

const shelf = (id: string, name: string, isPublic = true) =>
  ({ id, name, isPublic, ownerId: 'me', sortOrder: 0 }) as unknown as WithId<Shelf>;

const shelves = [shelf('main', 'Main shelf'), shelf('cook', 'Cookbooks', false)];

describe('ShelfFormDialog', () => {
  it('asks for a name, refuses duplicates, then creates with the cleaned name', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const onOpenChange = vi.fn();
    render(
      <ShelfFormDialog open onOpenChange={onOpenChange} shelves={shelves} onSubmit={onSubmit} />
    );

    await user.click(screen.getByRole('button', { name: 'Create' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Give the collection a name.');
    expect(onSubmit).not.toHaveBeenCalled();

    const name = screen.getByLabelText('Name');
    await user.type(name, 'cookbooks');
    await user.click(screen.getByRole('button', { name: 'Create' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'You already have a collection with that name.'
    );
    expect(name).toHaveAttribute('aria-invalid', 'true');

    await user.clear(name);
    await user.type(name, '  Kids’   room ');
    await user.click(screen.getByRole('switch', { name: 'Share with contacts' }));
    await user.click(screen.getByRole('button', { name: 'Create' }));
    expect(onSubmit).toHaveBeenCalledWith({ name: 'Kids’ room', isPublic: false });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renames without the sharing switch and keeps its own name allowed', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <ShelfFormDialog
        open
        onOpenChange={vi.fn()}
        shelves={shelves}
        editing={shelves[1]}
        onSubmit={onSubmit}
      />
    );
    expect(screen.getByRole('heading', { name: 'Rename collection' })).toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledWith({ name: 'Cookbooks', isPublic: false });
  });

  it('stays open when saving fails', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <ShelfFormDialog
        open
        onOpenChange={onOpenChange}
        shelves={shelves}
        onSubmit={vi.fn().mockRejectedValue(new Error('offline'))}
      />
    );
    await user.type(screen.getByLabelText('Name'), 'Poetry');
    await user.click(screen.getByRole('button', { name: 'Create' }));
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});

describe('DeleteShelfDialog', () => {
  it('moves the books to the chosen collection and warns when it is private', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    const kids = shelf('kids', 'Kids');
    render(
      <DeleteShelfDialog
        open
        onOpenChange={vi.fn()}
        shelf={kids}
        others={shelves}
        count={3}
        initialTargetId="main"
        onConfirm={onConfirm}
      />
    );
    expect(screen.getByText(/Its 3 books move/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cookbooks' }));
    expect(
      screen.getByText('Cookbooks is private, so contacts won’t see these books any more.')
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Delete collection' }));
    expect(onConfirm).toHaveBeenCalledWith('cook');
  });
});
