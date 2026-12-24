import { afterEach, describe, expect, it, vi } from 'vitest';

import { applyThemeColor } from '@/lib/theme';

import { askPersistentStorage } from './persistent-storage';

describe('askPersistentStorage', () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'storage');
    window.localStorage.clear();
  });

  it('asks once per browser and ignores the answer', async () => {
    const persist = vi.fn().mockResolvedValue(false);
    Object.defineProperty(navigator, 'storage', { value: { persist }, configurable: true });
    await askPersistentStorage();
    await askPersistentStorage();
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('asks once more after the app is installed', async () => {
    const persist = vi.fn().mockResolvedValue(false);
    Object.defineProperty(navigator, 'storage', { value: { persist }, configurable: true });
    await askPersistentStorage();
    vi.stubGlobal(
      'matchMedia',
      vi.fn((q: string) => ({ matches: q === '(display-mode: standalone)' }))
    );
    await askPersistentStorage();
    await askPersistentStorage();
    vi.unstubAllGlobals();
    expect(persist).toHaveBeenCalledTimes(2);
  });

  it('does nothing where the browser can’t keep storage', async () => {
    await expect(askPersistentStorage()).resolves.toBeUndefined();
  });
});

describe('applyThemeColor', () => {
  it('points both theme-color metas at the picked theme', () => {
    document.head.innerHTML =
      '<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">' +
      '<meta name="theme-color" content="#0a0a0a" media="(prefers-color-scheme: dark)">';
    applyThemeColor('dark');
    const metas = [...document.querySelectorAll('meta[name="theme-color"]')];
    expect(metas.map((m) => m.getAttribute('content'))).toEqual(['#0a0a0a', '#0a0a0a']);
    applyThemeColor('light');
    expect(metas.map((m) => m.getAttribute('content'))).toEqual(['#ffffff', '#ffffff']);
  });
});
