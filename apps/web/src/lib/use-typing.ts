import { useEffect, useState } from 'react';

/** Input types that don't bring up the on-screen keyboard. */
const NO_KEYBOARD = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'hidden',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
]);

/** Whether focusing this element opens the on-screen keyboard. */
export function opensKeyboard(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable || el instanceof HTMLTextAreaElement) return !isReadOnly(el);
  if (el instanceof HTMLInputElement) return !NO_KEYBOARD.has(el.type) && !isReadOnly(el);
  return false;
}

function isReadOnly(el: HTMLElement): boolean {
  return el.hasAttribute('readonly') || el.hasAttribute('disabled');
}

/**
 * Whether the on-screen keyboard is taking up the screen: the visible height has dropped well
 * below the screen's. Android's Back closes the keyboard but leaves the field focused, so focus
 * alone isn't enough. Without visualViewport, assume a focused field means the keyboard is up.
 */
export function keyboardUp(
  viewport: { height: number } | null = typeof window === 'undefined'
    ? null
    : window.visualViewport,
  screenHeight: number = typeof screen === 'undefined' ? 0 : screen.height
): boolean {
  if (!viewport || !screenHeight) return true;
  return viewport.height < screenHeight * 0.75;
}

function isTouch(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
}

/**
 * True while the on-screen keyboard is up on a touch device: a text field has focus and the
 * visible height has shrunk.
 * The phone layout hides its bottom tab bar then: with `interactive-widget=resizes-content`
 * Android puts fixed bars on top of the keyboard, where it would take a fifth of the screen.
 */
export function useTyping(): boolean {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    if (!isTouch()) return;
    const update = () => setTyping(opensKeyboard(document.activeElement) && keyboardUp());
    const onFocusOut = () => {
      // Focus moving from one field to the next fires focusout first; check once it settles.
      setTimeout(update, 0);
    };
    const viewport = window.visualViewport;
    document.addEventListener('focusin', update);
    document.addEventListener('focusout', onFocusOut);
    viewport?.addEventListener('resize', update);
    update();
    return () => {
      document.removeEventListener('focusin', update);
      document.removeEventListener('focusout', onFocusOut);
      viewport?.removeEventListener('resize', update);
    };
  }, []);
  return typing;
}
