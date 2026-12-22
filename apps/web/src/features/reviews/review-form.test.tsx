import { LIMITS } from '@lendshelf/core/types/model';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ReviewForm } from './review-form';
import { Stars } from './stars';

const setup = (props: Partial<Parameters<typeof ReviewForm>[0]> = {}) => {
  const onSave = vi.fn().mockResolvedValue(undefined);
  const onDelete = vi.fn().mockResolvedValue(undefined);
  render(
    <ReviewForm bookTitle="Dune" editing={false} onSave={onSave} onDelete={onDelete} {...props} />
  );
  return { onSave, onDelete, user: userEvent.setup() };
};

describe('ReviewForm', () => {
  it('needs a rating before it can be posted', async () => {
    const { onSave, user } = setup();
    const post = screen.getByRole('button', { name: 'Post review' });
    expect(post).toBeDisabled();
    expect(screen.getByText('Choose a star to rate')).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: '4 stars' }));
    expect(screen.getByText('Really liked it')).toBeInTheDocument();
    expect(post).toBeEnabled();

    await user.type(screen.getByLabelText('Your thoughts (optional)'), 'Sand everywhere.');
    await user.click(post);
    expect(onSave).toHaveBeenCalledWith(4, 'Sand everywhere.');
  });

  it('moves between stars with the arrow keys', async () => {
    const { user } = setup({ initialRating: 2 });
    const two = screen.getByRole('radio', { name: '2 stars' });
    expect(two).toHaveAttribute('aria-checked', 'true');
    expect(two).toHaveAttribute('tabindex', '0');
    two.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: '3 stars' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: '3 stars' })).toHaveFocus();
  });

  it('counts down the characters left near the limit', () => {
    setup({ initialRating: 5 });
    const box = screen.getByLabelText('Your thoughts (optional)');
    fireEvent.change(box, { target: { value: 'a'.repeat(LIMITS.reviewText - 50) } });
    expect(screen.getByText('50')).toBeInTheDocument();
  });

  it('edits a saved review and deletes it after confirming', async () => {
    const { onSave, onDelete, user } = setup({
      editing: true,
      initialRating: 3,
      initialText: 'Good',
    });
    expect(screen.getByLabelText('Your thoughts (optional)')).toHaveValue('Good');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(onSave).toHaveBeenCalledWith(3, 'Good');

    await user.click(screen.getByRole('button', { name: 'Delete review' }));
    expect(screen.getByRole('alertdialog', { name: 'Delete your review?' })).toHaveTextContent(
      'Your rating and text for “Dune” will be removed.'
    );
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(onDelete).toHaveBeenCalled());
  });

  it('stays on the form when saving fails', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('offline'));
    const { user } = setup({ initialRating: 1, onSave });
    await user.click(screen.getByRole('button', { name: 'Post review' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Post review' })).toBeEnabled());
  });
});

describe('Stars', () => {
  it('says the rating in words', () => {
    render(<Stars value={3.5} />);
    expect(screen.getByRole('img', { name: '3.5 out of 5 stars' })).toBeInTheDocument();
  });
});
