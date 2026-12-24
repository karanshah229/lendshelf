import { useContactsStore } from '@lendshelf/core/stores/contacts';
import { render, screen, waitFor } from '@testing-library/react';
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

describe('ManualContacts with the Contact Picker (Chrome on Android)', () => {
  const select = vi.fn();

  beforeEach(() => {
    select.mockReset();
    Object.defineProperty(navigator, 'contacts', { value: { select }, configurable: true });
    Object.defineProperty(window, 'ContactsManager', { value: class {}, configurable: true });
  });

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'contacts');
    Reflect.deleteProperty(window, 'ContactsManager');
  });

  it('offers no picker where the browser has none (iPhone, desktop)', () => {
    Reflect.deleteProperty(navigator, 'contacts');
    Reflect.deleteProperty(window, 'ContactsManager');
    render(<ManualContacts />);
    expect(screen.queryByRole('button', { name: 'Choose from contacts' })).not.toBeInTheDocument();
    expect(screen.getByText(/can’t read an address book/)).toBeInTheDocument();
  });

  it('offers the picker next to the form, and says so', () => {
    render(<ManualContacts />);
    expect(screen.getByRole('button', { name: 'Choose from contacts' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Add contact' })).toBeInTheDocument();
    expect(screen.getByText(/Choose people from your phone’s contacts/)).toBeInTheDocument();
    expect(screen.queryByText(/can’t read an address book/)).not.toBeInTheDocument();
  });

  it('adds every valid number of each picked person, normalised like a typed one', async () => {
    select.mockResolvedValue([
      { name: ['  Ravi Menon ', 'Ravi'], tel: ['98765 43210', '+91 99887 76655', '123'] },
      { name: [], tel: ['091234 56789'] },
      { name: ['Asha'], tel: ['+919876543210'] },
    ]);
    const user = userEvent.setup();
    render(<ManualContacts />);
    await user.click(screen.getByRole('button', { name: 'Choose from contacts' }));
    expect(select).toHaveBeenCalledWith(['name', 'tel'], { multiple: true });
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Added 3 numbers from your contacts.')
    );
    const added = useContactsStore.getState().manualContacts;
    expect(added).toEqual([
      { name: 'Ravi Menon', phone: '+919876543210' },
      { name: 'Ravi Menon', phone: '+919988776655' },
      { name: expect.stringMatching(/91234/), phone: '+919123456789' },
    ]);
  });

  it('says so when none of the picked people has a usable number', async () => {
    select.mockResolvedValue([{ name: ['Nobody'], tel: ['12'] }, { name: ['No phone'] }]);
    const user = userEvent.setup();
    render(<ManualContacts />);
    await user.click(screen.getByRole('button', { name: 'Choose from contacts' }));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('None of those contacts has a phone')
    );
    expect(useContactsStore.getState().manualContacts).toEqual([]);
  });

  it('does nothing when the picker is cancelled', async () => {
    select.mockResolvedValue([]);
    const user = userEvent.setup();
    render(<ManualContacts />);
    await user.click(screen.getByRole('button', { name: 'Choose from contacts' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Choose from contacts' })).toBeEnabled()
    );
    expect(useContactsStore.getState().manualContacts).toEqual([]);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('stays quiet when the picker fails to open', async () => {
    select.mockRejectedValue(new DOMException('busy', 'InvalidStateError'));
    const user = userEvent.setup();
    render(<ManualContacts />);
    await user.click(screen.getByRole('button', { name: 'Choose from contacts' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Choose from contacts' })).toBeEnabled()
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(useContactsStore.getState().manualContacts).toEqual([]);
  });
});
