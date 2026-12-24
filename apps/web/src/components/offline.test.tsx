import { act, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useOnline } from '@/lib/use-online';

import { OFFLINE_MESSAGE, OfflineBanner, OfflineHint, offlineDescription } from './offline';

function goOffline(offline: boolean) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(!offline);
  act(() => {
    window.dispatchEvent(new Event(offline ? 'offline' : 'online'));
  });
}

afterEach(() => vi.restoreAllMocks());

describe('useOnline', () => {
  it('follows the online and offline events', () => {
    const { result } = renderHook(() => useOnline());
    expect(result.current).toBe(true);
    goOffline(true);
    expect(result.current).toBe(false);
    goOffline(false);
    expect(result.current).toBe(true);
  });
});

describe('OfflineBanner and OfflineHint', () => {
  it('show only while offline', () => {
    render(
      <>
        <OfflineBanner />
        <OfflineHint id="hint">Sending a code needs a connection.</OfflineHint>
      </>
    );
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByText(/needs a connection/)).not.toBeInTheDocument();

    goOffline(true);
    expect(screen.getByRole('status')).toHaveTextContent(OFFLINE_MESSAGE);
    expect(screen.getByText('Sending a code needs a connection.').closest('p')).toHaveAttribute(
      'id',
      'hint'
    );

    goOffline(false);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('describes a control only while offline', () => {
    expect(offlineDescription(true, 'hint')).toBeUndefined();
    expect(offlineDescription(false, 'hint')).toBe('hint');
  });
});
