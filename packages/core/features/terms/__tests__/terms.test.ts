import { signOut } from '../../../firebase';
import { api } from '../../../lib/api';
import { selectStatus, useSessionStore } from '../../../stores/session';
import type { AuthUser } from '../../../firebase';
import { acceptCurrentTerms, declineTermsAndSignOut } from '../actions';
import { hasAcceptedTerms, TERMS_SECTIONS, TERMS_SUMMARY, TERMS_VERSION } from '../terms';

jest.mock('../../../firebase', () => ({ signOut: jest.fn(async () => undefined) }));
jest.mock('../../../lib/api', () => ({ api: { acceptTerms: jest.fn() } }));

const acceptTerms = jest.mocked(api.acceptTerms);
const user = { uid: 'u1', phoneNumber: '+919000000001' } as unknown as AuthUser;

beforeEach(() => {
  acceptTerms.mockReset();
  jest.mocked(signOut).mockClear();
  useSessionStore.getState().setUser(user);
  useSessionStore.getState().setProfile(null);
  useSessionStore.getState().setUserDoc(null);
  useSessionStore.getState().setTermsDeclined(false);
});

describe('hasAcceptedTerms', () => {
  it('needs the current version or a later one', () => {
    expect(hasAcceptedTerms(undefined)).toBe(false);
    expect(hasAcceptedTerms(null)).toBe(false);
    expect(hasAcceptedTerms(TERMS_VERSION - 1)).toBe(false);
    expect(hasAcceptedTerms(TERMS_VERSION)).toBe(true);
    expect(hasAcceptedTerms(TERMS_VERSION + 1)).toBe(true);
  });

  it('has a summary and numbered sections to show', () => {
    expect(TERMS_SUMMARY.length).toBeGreaterThan(0);
    expect(TERMS_SECTIONS.every((s) => s.heading && s.paragraphs.length > 0)).toBe(true);
  });
});

describe('acceptCurrentTerms', () => {
  it('records the current version, then lets the gate move on', async () => {
    acceptTerms.mockResolvedValue({ ok: true });
    expect(selectStatus(useSessionStore.getState())).toBe('needsTerms');
    await acceptCurrentTerms();
    expect(acceptTerms).toHaveBeenCalledWith({ version: TERMS_VERSION, adult: true });
    expect(selectStatus(useSessionStore.getState())).toBe('needsProfile');
  });

  it('stays on the terms when the call fails', async () => {
    acceptTerms.mockRejectedValue(new Error('offline'));
    await expect(acceptCurrentTerms()).rejects.toThrow('offline');
    expect(selectStatus(useSessionStore.getState())).toBe('needsTerms');
  });
});

describe('declineTermsAndSignOut', () => {
  it('signs out and leaves a note for the phone step', async () => {
    await declineTermsAndSignOut();
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(useSessionStore.getState().termsDeclined).toBe(true);
  });
});
