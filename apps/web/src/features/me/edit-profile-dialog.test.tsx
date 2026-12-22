import { api } from '@lendshelf/core/lib/api';
import { LIMITS } from '@lendshelf/core/types/model';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { EditProfileDialog, profileNameError } from './edit-profile-dialog';

vi.mock('@lendshelf/core/lib/api', () => ({ api: { completeProfile: vi.fn() } }));

describe('profileNameError', () => {
  it('needs a name within the limit', () => {
    expect(profileNameError('   ')).toBe('Enter your name.');
    expect(profileNameError('x'.repeat(LIMITS.profileName + 1))).toMatch(/Keep it under/);
    expect(profileNameError(' Asha ')).toBeNull();
  });
});

describe('EditProfileDialog', () => {
  beforeEach(() => vi.mocked(api.completeProfile).mockReset());

  it('saves the trimmed name and note, then closes', async () => {
    vi.mocked(api.completeProfile).mockResolvedValue(undefined as never);
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(<EditProfileDialog open onOpenChange={onOpenChange} name="Asha" pickupNote={null} />);

    const save = screen.getByRole('button', { name: 'Save' });
    expect(save).toBeDisabled();
    await user.type(screen.getByLabelText('Pickup note'), '  Weekends  ');
    await user.click(save);

    expect(api.completeProfile).toHaveBeenCalledWith({ name: 'Asha', pickupNote: 'Weekends' });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows the name error and blocks Save', async () => {
    const user = userEvent.setup();
    render(<EditProfileDialog open onOpenChange={vi.fn()} name="Asha" pickupNote={null} />);
    await user.clear(screen.getByLabelText('Name'));
    await user.type(screen.getByLabelText('Name'), ' ');
    expect(screen.getByRole('alert')).toHaveTextContent('Enter your name.');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });
});
