import { signOut, type AuthUser } from '@lendshelf/core/firebase';
import { TERMS_DECLINED_MESSAGE } from '@lendshelf/core/features/terms/actions';
import {
  TERMS_CONFIRM_LINE,
  TERMS_SECTIONS,
  TERMS_VERSION,
} from '@lendshelf/core/features/terms/terms';
import { api } from '@lendshelf/core/lib/api';
import { selectStatus, useSessionStore } from '@lendshelf/core/stores/session';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';

import AcceptTermsPage from './accept-terms';
import PhonePage from './phone';

vi.mock('@lendshelf/core/lib/api', () => ({ api: { acceptTerms: vi.fn() } }));
vi.mock('@lendshelf/core/firebase', () => ({
  signOut: vi.fn(async () => undefined),
  startPhoneSignIn: vi.fn(),
}));

const acceptTerms = vi.mocked(api.acceptTerms);
const status = () => selectStatus(useSessionStore.getState());

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/accept-terms']}>
      <Routes>
        <Route path="/accept-terms" element={<AcceptTermsPage />} />
        <Route path="/privacy" element={<p>Privacy page</p>} />
        <Route path="/phone" element={<PhonePage />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  acceptTerms.mockReset();
  vi.mocked(signOut).mockClear();
  useSessionStore.getState().setUser({ uid: 'u1', phoneNumber: '+919876543210' } as AuthUser);
  useSessionStore.getState().setProfile(null);
  useSessionStore.getState().setUserDoc(null);
  useSessionStore.getState().setTermsDeclined(false);
});

afterEach(() => vi.restoreAllMocks());

describe('Terms of use (sign-in step 3)', () => {
  it('shows the summary, every section and a link to the privacy policy', async () => {
    const user = userEvent.setup();
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'Terms of use' })).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Step 3 of 5' })).toBeInTheDocument();
    expect(screen.getByText(/^Last updated /)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'In short' })).toBeInTheDocument();
    const full = screen.getByRole('region', { name: 'Full terms of use' });
    expect(full).toHaveAttribute('tabindex', '0');
    for (const s of TERMS_SECTIONS) {
      expect(screen.getByRole('heading', { name: s.heading })).toBeInTheDocument();
    }
    await user.click(screen.getByRole('link', { name: 'privacy policy' }));
    expect(screen.getByText('Privacy page')).toBeInTheDocument();
  });

  it('“I agree” records the current version and moves the gate on', async () => {
    acceptTerms.mockResolvedValue({ ok: true });
    const user = userEvent.setup();
    renderPage();
    expect(status()).toBe('needsTerms');
    const agree = screen.getByRole('button', { name: 'I agree' });
    // No age checkbox: the button itself confirms 18+, said right above it.
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(agree).toBeEnabled();
    expect(agree).toHaveAccessibleDescription(TERMS_CONFIRM_LINE);
    await user.click(agree);
    expect(acceptTerms).toHaveBeenCalledWith({ version: TERMS_VERSION });
    expect(status()).toBe('needsProfile');
  });

  it('shows an error and stays when saving fails', async () => {
    acceptTerms.mockRejectedValue(new Error('offline'));
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole('button', { name: 'I agree' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'I agree' })).toBeEnabled();
    expect(status()).toBe('needsTerms');
  });

  it('“I don’t agree” in a tab it can’t close signs out and the phone page says why', async () => {
    const close = vi.spyOn(window, 'close').mockImplementation(() => undefined);
    const user = userEvent.setup();
    const { unmount } = renderPage();
    const decline = screen.getByRole('button', { name: 'I don’t agree' });
    expect(decline).toHaveAccessibleDescription('Choosing “I don’t agree” signs you out.');
    await user.click(decline);
    expect(close).toHaveBeenCalled();
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(acceptTerms).not.toHaveBeenCalled();
    unmount();

    render(
      <MemoryRouter initialEntries={['/phone']}>
        <PhonePage />
      </MemoryRouter>
    );
    expect(screen.getByRole('status')).toHaveTextContent(TERMS_DECLINED_MESSAGE);
    // Shown once: the note is cleared for the next visit.
    expect(useSessionStore.getState().termsDeclined).toBe(false);
  });
});
