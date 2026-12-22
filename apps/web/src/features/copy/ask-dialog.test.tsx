import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';

import { AskDialog, type AskTarget } from './ask-dialog';

const mocks = vi.hoisted(() => ({
  requestLoan: vi.fn(),
  openWhatsApp: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  asBorrower: [] as unknown[],
}));

vi.mock('@lendshelf/core/lib/api', () => ({ api: { requestLoan: mocks.requestLoan } }));
vi.mock('@lendshelf/core/features/shared/whatsapp-open', () => ({
  openWhatsApp: mocks.openWhatsApp,
}));
vi.mock('@lendshelf/core/features/push-ask/ask', () => ({ askForPushInContext: vi.fn() }));
vi.mock('@lendshelf/core/hooks/use-auth', () => ({
  useUid: () => 'me',
  useProfile: () => ({ profile: { name: 'Asha Rao', pickupNote: 'Front desk' } }),
}));
vi.mock('@lendshelf/core/hooks/use-items', () => ({ useItem: () => ({ item: null }) }));
vi.mock('@lendshelf/core/hooks/use-loans', () => ({
  useMyLoans: () => ({ asBorrower: mocks.asBorrower }),
}));
vi.mock('@lendshelf/core/features/loans/use-loan-people', () => ({
  useLoanPeople: () => ({ name: () => 'Kabir' }),
}));
vi.mock('sonner', () => ({ toast: { success: mocks.toastSuccess, error: mocks.toastError } }));

const TARGET: AskTarget = {
  itemId: 'item1',
  title: 'Dune',
  coverUrl: null,
  ownerName: 'Asha Rao',
  ownerId: 'asha',
  workId: 'w1',
};

function renderDialog(onOpenChange = vi.fn(), onSent = vi.fn()) {
  render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route
          path="/"
          element={<AskDialog target={TARGET} onOpenChange={onOpenChange} onSent={onSent} />}
        />
        <Route path="/loan/:loanId" element={<p>Loan page</p>} />
      </Routes>
    </MemoryRouter>
  );
  return { onOpenChange, onSent, user: userEvent.setup() };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.asBorrower = [];
});

describe('AskDialog', () => {
  it('shows the owner’s first name, the book and their pickup note', () => {
    renderDialog();
    expect(screen.getByRole('dialog', { name: 'Ask Asha to borrow' })).toBeInTheDocument();
    expect(screen.getByText('Dune')).toBeInTheDocument();
    expect(screen.getByText('Pickup: Front desk')).toBeInTheDocument();
  });

  it('sends the request with the note, then opens WhatsApp', async () => {
    mocks.requestLoan.mockResolvedValue({ loanId: 'loan1', ownerPhone: '+919800000000' });
    const { user, onOpenChange, onSent } = renderDialog();
    await user.type(screen.getByLabelText('Note to the owner'), '  Saturday?  ');
    await user.click(screen.getByRole('button', { name: 'Send request' }));

    await waitFor(() => expect(mocks.openWhatsApp).toHaveBeenCalled());
    expect(mocks.requestLoan).toHaveBeenCalledWith({ itemId: 'item1', message: 'Saturday?' });
    expect(mocks.toastSuccess).toHaveBeenCalledWith('Request sent', {
      description: 'Asha Rao can accept it in LendShelf.',
    });
    expect(onSent).toHaveBeenCalledWith('loan1');
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(mocks.openWhatsApp.mock.calls[0]?.[0]).toBe('+919800000000');
    expect(mocks.openWhatsApp.mock.calls[0]?.[1]).toContain('Dune');
  });

  it('opens my existing request when the first try already went through', async () => {
    mocks.asBorrower = [
      {
        id: 'loanOld',
        itemId: 'item1',
        borrowerUid: 'me',
        ownerId: 'asha',
        status: 'requested',
        workId: 'w1',
        ownerPhone: '+919800000000',
      },
    ];
    mocks.requestLoan.mockRejectedValue(
      Object.assign(new Error('exists'), { code: 'functions/already-exists' })
    );
    const { user, onSent } = renderDialog();
    await user.click(screen.getByRole('button', { name: 'Send request' }));

    expect(await screen.findByText('Loan page')).toBeInTheDocument();
    expect(onSent).toHaveBeenCalledWith('loanOld');
    expect(mocks.openWhatsApp).toHaveBeenCalled();
    expect(mocks.toastError).not.toHaveBeenCalled();
  });

  it('says so when the request fails', async () => {
    mocks.requestLoan.mockRejectedValue(new Error(''));
    const { user, onOpenChange } = renderDialog();
    await user.click(screen.getByRole('button', { name: 'Send request' }));
    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith('Couldn’t send the request.')
    );
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('warns when I already asked someone else for this book', () => {
    mocks.asBorrower = [
      {
        id: 'other',
        itemId: 'item2',
        borrowerUid: 'me',
        ownerId: 'kabir',
        status: 'requested',
        workId: 'w1',
      },
    ];
    renderDialog();
    expect(screen.getByRole('alert')).toHaveTextContent('You’ve already asked Kabir for this.');
  });
});
