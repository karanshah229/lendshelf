import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { IsbnEntry } from './scan-panel';

describe('IsbnEntry', () => {
  it('asks for digits, refuses a bad ISBN, then adds a good one and clears', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockReturnValue('added');
    render(<IsbnEntry onSubmit={onSubmit} prominent />);
    const field = screen.getByLabelText('ISBN');

    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Type the 10 or 13 digits.');

    await user.type(field, '12345{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'That isn’t a valid ISBN. Check the digits.'
    );
    expect(onSubmit).not.toHaveBeenCalled();

    await user.clear(field);
    await user.type(field, '0-14-143951-3{Enter}');
    expect(onSubmit).toHaveBeenCalledWith('9780141439518');
    expect(field).toHaveValue('');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says when the ISBN is already in the list and keeps it typed', async () => {
    const user = userEvent.setup();
    render(<IsbnEntry onSubmit={() => 'duplicate'} prominent={false} />);
    const field = screen.getByLabelText('ISBN');
    await user.type(field, '9780141439518{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('Already in the list below.');
    expect(field).toHaveValue('9780141439518');
  });
});
