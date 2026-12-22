import { ts } from '@lendshelf/core/features/loans/__fixtures__/loans';
import { addDays, startOfDay } from '@lendshelf/core/lib/dates';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { DueDateDialog, type DueDateDialogProps } from './due-date-dialog';

const today = startOfDay(new Date());

function open(props: Partial<DueDateDialogProps> = {}) {
  const onConfirm = vi.fn<DueDateDialogProps['onConfirm']>(async () => {});
  const onOpenChange = vi.fn();
  render(
    <DueDateDialog
      open
      onOpenChange={onOpenChange}
      mode="accept"
      title="Lend to Ravi"
      confirmLabel="Lend to Ravi"
      onConfirm={onConfirm}
      {...props}
    />
  );
  return { onConfirm, onOpenChange };
}

describe('DueDateDialog', () => {
  it('starts accepting at 3 weeks and confirms the picked date', async () => {
    const user = userEvent.setup();
    const { onConfirm, onOpenChange } = open();
    expect(screen.getByRole('dialog', { name: 'Lend to Ravi' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '3 weeks' })).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: '1 week' }));
    expect(screen.getByRole('button', { name: '1 week' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Lend to Ravi' }));
    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith(addDays(today, 7)));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('lends with no due date', async () => {
    const user = userEvent.setup();
    const { onConfirm } = open();
    await user.click(screen.getByRole('button', { name: 'No due date' }));
    expect(screen.queryByLabelText('Or pick a day')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Lend to Ravi' }));
    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith(null));
  });

  it('shows the warning about other requests', () => {
    open({ warning: 'Kabir’s request will be declined.' });
    expect(screen.getByRole('alert')).toHaveTextContent('Kabir’s request will be declined.');
  });

  it('says why a typed day can’t be used and keeps the last good one', async () => {
    const user = userEvent.setup();
    const { onConfirm } = open();
    const field = screen.getByLabelText('Or pick a day');
    await user.clear(field);
    await user.type(field, '2000-01-01');
    expect(screen.getByText('Pick today or a later day.')).toBeInTheDocument();
    expect(field).toHaveAttribute('aria-invalid', 'true');
    await user.click(screen.getByRole('button', { name: 'Lend to Ravi' }));
    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith(addDays(today, 21)));
  });

  it('offers Remove due date when changing a dated loan', async () => {
    const user = userEvent.setup();
    const { onConfirm } = open({
      mode: 'change',
      title: 'Change due date',
      currentDue: ts(addDays(today, 3)),
      confirmLabel: 'Save due date',
      removeLabel: 'Remove due date',
    });
    await user.click(screen.getByRole('button', { name: 'Remove due date' }));
    // The confirm button takes the remove label.
    const buttons = screen.getAllByRole('button', { name: 'Remove due date' });
    await user.click(buttons[buttons.length - 1]!);
    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith(null));
  });

  it('stays open when confirming fails', async () => {
    const user = userEvent.setup();
    const { onOpenChange } = open({
      onConfirm: async () => {
        throw new Error('offline');
      },
    });
    await user.click(screen.getByRole('button', { name: 'Lend to Ravi' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Lend to Ravi' })).toBeEnabled());
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});
