import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { keyboardUp, opensKeyboard, useTyping } from './use-typing';

function Probe() {
  const typing = useTyping();
  return (
    <div>
      <input aria-label="name" />
      <input aria-label="agree" type="checkbox" />
      <span>{typing ? 'typing' : 'idle'}</span>
    </div>
  );
}

function setTouch(coarse: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: coarse }))
  );
}

describe('opensKeyboard', () => {
  it('is true for text fields only', () => {
    const text = document.createElement('input');
    const box = document.createElement('input');
    box.type = 'checkbox';
    const ro = document.createElement('input');
    ro.readOnly = true;
    expect(opensKeyboard(text)).toBe(true);
    expect(opensKeyboard(document.createElement('textarea'))).toBe(true);
    expect(opensKeyboard(box)).toBe(false);
    expect(opensKeyboard(ro)).toBe(false);
    expect(opensKeyboard(document.createElement('button'))).toBe(false);
    expect(opensKeyboard(null)).toBe(false);
  });
});

describe('keyboardUp', () => {
  it('compares the visible height with the screen', () => {
    expect(keyboardUp({ height: 420 }, 915)).toBe(true);
    expect(keyboardUp({ height: 830 }, 915)).toBe(false);
  });

  it('assumes the keyboard is up when it can’t tell', () => {
    expect(keyboardUp(null, 915)).toBe(true);
    expect(keyboardUp({ height: 830 }, 0)).toBe(true);
  });
});

describe('useTyping', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('follows focus on a touch device', async () => {
    vi.useFakeTimers();
    setTouch(true);
    render(<Probe />);
    expect(screen.getByText('idle')).toBeInTheDocument();
    act(() => screen.getByLabelText('name').focus());
    expect(screen.getByText('typing')).toBeInTheDocument();
    act(() => {
      screen.getByLabelText('agree').focus();
      vi.runAllTimers();
    });
    expect(screen.getByText('idle')).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('stays idle on a computer', () => {
    setTouch(false);
    render(<Probe />);
    act(() => screen.getByLabelText('name').focus());
    expect(screen.getByText('idle')).toBeInTheDocument();
  });
});
