import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  registerServiceWorker,
  showUpdateToast,
  UPDATE_TOAST_ID,
  type WorkboxLike,
} from './register-sw';

const toast = vi.hoisted(() => vi.fn());
vi.mock('@/lib/toast', () => ({ toast }));

function fakeWorkbox() {
  const listeners: Record<string, (() => void)[]> = {};
  const registration = { update: vi.fn().mockResolvedValue(undefined) };
  const wb: WorkboxLike & { fire(type: string): void } = {
    addEventListener: (type, l) => {
      listeners[type] = [...(listeners[type] ?? []), l];
    },
    messageSkipWaiting: vi.fn(),
    register: vi.fn().mockResolvedValue(registration),
    fire: (type) => listeners[type]?.forEach((l) => l()),
  };
  return { wb, registration };
}

describe('registerServiceWorker', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    toast.mockReset();
  });

  it('does nothing outside production builds (dev, tests)', async () => {
    const createWorkbox = vi.fn();
    await registerServiceWorker({ createWorkbox });
    expect(createWorkbox).not.toHaveBeenCalled();
  });

  it('offers a waiting version, and Reload makes it take over before reloading', async () => {
    const { wb } = fakeWorkbox();
    const onUpdateReady = vi.fn();
    const reloadPage = vi.fn();
    await registerServiceWorker({
      enabled: true,
      createWorkbox: () => wb,
      onUpdateReady,
      reloadPage,
    });
    expect(wb.register).toHaveBeenCalled();

    wb.fire('waiting');
    expect(onUpdateReady).toHaveBeenCalledTimes(1);
    const reload = onUpdateReady.mock.calls[0]![0] as () => void;
    reload();
    expect(wb.messageSkipWaiting).toHaveBeenCalled();
    expect(reloadPage).not.toHaveBeenCalled();
    wb.fire('controlling');
    expect(reloadPage).toHaveBeenCalled();
  });

  it('looks for a new version every hour and when the app comes back to the front', async () => {
    const { wb, registration } = fakeWorkbox();
    await registerServiceWorker({ enabled: true, createWorkbox: () => wb });
    vi.advanceTimersByTime(60 * 60 * 1000);
    expect(registration.update).toHaveBeenCalledTimes(1);

    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(registration.update).toHaveBeenCalledTimes(2);
  });

  it('keeps working as a web page when registration fails', async () => {
    const { wb } = fakeWorkbox();
    wb.register = vi.fn().mockRejectedValue(new Error('blocked'));
    await expect(
      registerServiceWorker({ enabled: true, createWorkbox: () => wb })
    ).resolves.toBeUndefined();
  });
});

describe('showUpdateToast', () => {
  it('stays until used, with a Reload action', () => {
    const reload = vi.fn();
    showUpdateToast(reload);
    expect(toast).toHaveBeenCalledWith(
      'A new version of LendShelf is ready',
      expect.objectContaining({ id: UPDATE_TOAST_ID, duration: Infinity })
    );
    const opts = toast.mock.calls[0]![1] as { action: { label: string; onClick: () => void } };
    expect(opts.action.label).toBe('Reload');
    opts.action.onClick();
    expect(reload).toHaveBeenCalled();
  });
});
