import { useContactsStore } from '@lendshelf/core/stores/contacts';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ManualContacts } from './manual-contacts';

beforeEach(() => {
  useContactsStore.setState({ manualByUid: {}, manualContacts: [] });
  useContactsStore.getState().setCurrentUid('me');
});

describe('ManualContacts', () => {
  it('keeps Add contact off until a number is typed', () => {
    render(<ManualContacts />);
    expect(screen.getByRole('button', { name: 'Add contact' })).toBeDisabled();
    expect(screen.getByText('No contacts added yet.')).toBeInTheDocument();
  });

  it('refuses a number that is not a phone number', async () => {
    const user = userEvent.setup();
    render(<ManualContacts />);
    await user.type(screen.getByLabelText('Phone number'), '123');
    await user.click(screen.getByRole('button', { name: 'Add contact' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid phone number.');
    expect(screen.getByLabelText('Phone number')).toHaveAttribute('aria-invalid', 'true');
    expect(useContactsStore.getState().manualContacts).toEqual([]);
  });

  it('clears the error as soon as the number changes', async () => {
    const user = userEvent.setup();
    render(<ManualContacts />);
    await user.type(screen.getByLabelText('Phone number'), '123');
    await user.click(screen.getByRole('button', { name: 'Add contact' }));
    await user.type(screen.getByLabelText('Phone number'), '4');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('adds a contact with the number in E.164 and empties the fields', async () => {
    const user = userEvent.setup();
    render(<ManualContacts />);
    await user.type(screen.getByLabelText('Name'), '  Ravi Menon ');
    await user.type(screen.getByLabelText('Phone number'), '98765 43210');
    await user.click(screen.getByRole('button', { name: 'Add contact' }));
    expect(useContactsStore.getState().manualContacts).toEqual([
      { name: 'Ravi Menon', phone: '+919876543210' },
    ]);
    expect(screen.getByLabelText('Name')).toHaveValue('');
    expect(screen.getByLabelText('Phone number')).toHaveValue('');
    expect(screen.getByText('Ravi Menon')).toBeInTheDocument();
  });

  it('names a contact by its number when no name is given, and adds on Enter', async () => {
    const user = userEvent.setup();
    render(<ManualContacts />);
    await user.type(screen.getByLabelText('Phone number'), '9876543210{Enter}');
    const [contact] = useContactsStore.getState().manualContacts;
    expect(contact?.phone).toBe('+919876543210');
    expect(contact?.name).toMatch(/98765/);
  });

  it('removes a contact', async () => {
    useContactsStore.getState().addManualContacts([{ name: 'Asha', phone: '+919876543210' }]);
    const user = userEvent.setup();
    render(<ManualContacts />);
    await user.click(screen.getByRole('button', { name: 'Remove Asha' }));
    expect(useContactsStore.getState().manualContacts).toEqual([]);
    expect(screen.getByText('No contacts added yet.')).toBeInTheDocument();
  });
});
