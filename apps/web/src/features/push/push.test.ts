import { describe, expect, it, vi } from 'vitest';

import { setAppBadge } from './badge';
import { nextWebTokens, readDevice, webPushSupport, writeDevice } from './device';
import { webPushState } from './use-web-push';

describe('web push support', () => {
  it('asks iPhone users to install first', () => {
    expect(webPushSupport({ hasPush: true, ios: true })).toBe('supported');
    expect(webPushSupport({ hasPush: false, ios: true })).toBe('install-first');
    expect(webPushSupport({ hasPush: false, ios: false })).toBe('unsupported');
  });
});

describe('nextWebTokens', () => {
  it('adds with arrayUnion while there is room, else trims to the newest 5', () => {
    expect(nextWebTokens([], 't')).toBe('union');
    expect(nextWebTokens(['a', 't'], 't')).toBe('keep');
    expect(nextWebTokens(['1', '2', '3', '4', '5'], 't')).toEqual(['2', '3', '4', '5', 't']);
    expect(nextWebTokens(['1', '2', '3', '4', '5', 't'], 't')).toEqual(['2', '3', '4', '5', 't']);
  });
});

describe('webPushState', () => {
  const base = {
    support: 'supported' as const,
    permission: 'granted' as const,
    registeredFor: 'u1',
    off: false,
    uid: 'u1',
  };
  it('is on only when allowed, registered for this user and not turned off', () => {
    expect(webPushState(base)).toBe('on');
    expect(webPushState({ ...base, off: true })).toBe('off');
    expect(webPushState({ ...base, registeredFor: 'u2' })).toBe('off');
    expect(webPushState({ ...base, permission: 'default' })).toBe('off');
    expect(webPushState({ ...base, permission: 'denied' })).toBe('denied');
    expect(webPushState({ ...base, support: 'install-first', permission: 'unsupported' })).toBe(
      'install-first'
    );
    expect(webPushState({ ...base, support: 'unsupported', permission: 'unsupported' })).toBe(
      'unsupported'
    );
  });
});

describe('device record', () => {
  it('round-trips through localStorage', () => {
    writeDevice({ uid: 'u1', token: 't' });
    expect(readDevice()).toEqual({ uid: 'u1', token: 't' });
    writeDevice({});
    expect(readDevice()).toEqual({});
  });
});

describe('setAppBadge', () => {
  it('sets a count, clears at zero and ignores missing support', () => {
    const nav = {
      setAppBadge: vi.fn(async () => undefined),
      clearAppBadge: vi.fn(async () => undefined),
    };
    setAppBadge(4, nav as unknown as Navigator);
    setAppBadge(0, nav as unknown as Navigator);
    expect(nav.setAppBadge).toHaveBeenCalledWith(4);
    expect(nav.clearAppBadge).toHaveBeenCalledTimes(1);
    expect(() => setAppBadge(2, {} as Navigator)).not.toThrow();
  });
});
