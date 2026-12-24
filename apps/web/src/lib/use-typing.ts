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

function isTouch(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
}

/**
 * True while a text field has focus on a touch device, i.e. while the on-screen keyboard is up.
 * The phone layout hides its bottom tab bar then: with `interactive-widget=resizes-content`
 * Android puts fixed bars on top of the keyboard, where it would take a fifth of the screen.
 */
export function useTyping(): boolean {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    if (!isTouch()) return;
    const update = () => setTyping(opensKeyboard(document.activeElement));
    const onFocusOut = () => {
      // Focus moving from one field to the next fires focusout first; check once it settles.
      setTimeout(update, 0);
    };
    document.addEventListener('focusin', update);
    document.addEventListener('focusout', onFocusOut);
    update();
    return () => {
      document.removeEventListener('focusin', update);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);
  return typing;
}
