import { isOnboarded, useContactsStore } from '@lendshelf/core/stores/contacts';

import { finishContactsStep } from './finish-contacts-step';

beforeEach(() => useContactsStore.setState({ onboarded: {} }));

describe('finishContactsStep', () => {
  it('marks the step done for this user, then opens Home in place of the step', () => {
    const navigate = vi.fn();
    finishContactsStep('u1', navigate);
    expect(isOnboarded(useContactsStore.getState().onboarded, 'u1')).toBe(true);
    expect(navigate).toHaveBeenCalledWith('/', { replace: true });
  });

  it('keeps other users’ flags', () => {
    useContactsStore.getState().markOnboarded('u0');
    finishContactsStep('u1', vi.fn());
    expect(useContactsStore.getState().onboarded).toEqual({ u0: true, u1: true });
  });

  it('does nothing without a signed-in user', () => {
    const navigate = vi.fn();
    finishContactsStep('', navigate);
    expect(useContactsStore.getState().onboarded).toEqual({});
    expect(navigate).not.toHaveBeenCalled();
  });
});
