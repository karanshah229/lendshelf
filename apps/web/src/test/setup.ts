import '@testing-library/jest-dom/vitest';

import { setPlatform } from '@lendshelf/core/platform';
import { fakePlatform } from '@lendshelf/core/platform/testing';

setPlatform({ ...fakePlatform(), os: 'web' });

// Radix Switch and Select measure themselves; jsdom has no ResizeObserver.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
