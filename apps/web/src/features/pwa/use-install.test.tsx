import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { firePrompt, pretend, UA } from '@/test/pwa';

import { installPlatform, listenForInstall, resetInstallState, useInstall } from './use-install';

describe('installPlatform', () => {
  it.each([
    [UA.iphoneSafari, 5, false, 'ios-safari'],
    [UA.ipadSafari, 5, false, 'ios-safari'],
    [UA.iphoneChrome, 5, false, 'ios-other'],
    [UA.iphoneFirefox, 5, false, 'ios-other'],
    [UA.iphoneInstagram, 5, false, 'unsupported'],
    [UA.androidChrome, 5, true, 'android-prompt'],
    [UA.androidSamsung, 5, true, 'android-prompt'],
    [UA.androidChrome, 5, false, 'android-manual'],
    [UA.androidFirefox, 5, false, 'android-manual'],
    [UA.androidWebView, 5, false, 'unsupported'],
    [UA.desktopChrome, 0, true, 'desktop-prompt'],
    [UA.desktopChrome, 0, false, 'unsupported'],
    [UA.macSafari, 0, false, 'unsupported'],
  ] as const)('%s (touch %i, prompt %s) → %s', (userAgent, maxTouchPoints, prompt, expected) => {
    expect(installPlatform({ userAgent, maxTouchPoints }, prompt)).toBe(expected);
  });
});

describe('useInstall', () => {
  beforeAll(() => listenForInstall());
  afterEach(() => {
    act(() => resetInstallState());
    vi.restoreAllMocks();
  });

  it('catches Chrome’s prompt, hides its mini-infobar and shows it on demand', async () => {
    pretend({ userAgent: UA.androidChrome, touch: 5 });
    const { result } = renderHook(() => useInstall());
    expect(result.current.platform).toBe('android-manual');
    expect(result.current.isPhone).toBe(true);

    let event!: ReturnType<typeof firePrompt>;
    act(() => {
      event = firePrompt('accepted');
    });
    expect(event.defaultPrevented).toBe(true);
    expect(result.current.canPrompt).toBe(true);
    expect(result.current.platform).toBe('android-prompt');

    let accepted = false;
    await act(async () => {
      accepted = await result.current.prompt();
    });
    expect(event.prompt).toHaveBeenCalled();
    expect(accepted).toBe(true);
    // One prompt per event.
    expect(result.current.canPrompt).toBe(false);
  });

  it('reports a dismissed prompt', async () => {
    pretend({ userAgent: UA.desktopChrome });
    const { result } = renderHook(() => useInstall());
    act(() => {
      firePrompt('dismissed');
    });
    expect(result.current.platform).toBe('desktop-prompt');
    let accepted = true;
    await act(async () => {
      accepted = await result.current.prompt();
    });
    expect(accepted).toBe(false);
  });

  it('knows when it runs installed', () => {
    pretend({ userAgent: UA.androidChrome, touch: 5, standalone: true });
    const { result } = renderHook(() => useInstall());
    expect(result.current.installed).toBe(true);
  });

  it('knows when it runs from the iPhone Home Screen', () => {
    pretend({ userAgent: UA.iphoneSafari, touch: 5 });
    Object.defineProperty(navigator, 'standalone', { value: true, configurable: true });
    const { result } = renderHook(() => useInstall());
    expect(result.current.installed).toBe(true);
    expect(result.current.platform).toBe('ios-safari');
    Reflect.deleteProperty(navigator, 'standalone');
  });

  it('counts as installed after appinstalled, and drops the prompt', () => {
    pretend({ userAgent: UA.androidChrome, touch: 5 });
    const { result } = renderHook(() => useInstall());
    act(() => {
      firePrompt();
    });
    act(() => {
      window.dispatchEvent(new Event('appinstalled'));
    });
    expect(result.current.installed).toBe(true);
    expect(result.current.canPrompt).toBe(false);
  });
});
