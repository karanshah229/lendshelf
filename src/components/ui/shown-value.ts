import { useCallback, useState } from 'react';

/**
 * Text fields keep their own copy of the text they show.
 *
 * Dialogs and sheets draw their content through a portal (`@rn-primitives/portal`), which hands
 * new props to the content one render after the change. A field inside one then renders once with
 * the new native text but the old `value`, so React Native writes the old text back and the cursor
 * returns to where the user tapped. Typing in the middle of a prefilled field came out reversed
 * ("abc" became "cba", Android, 28 Nov 2026).
 *
 * The field shows the text it was just given by the keyboard, in the same render, and takes the
 * `value` prop only when that prop changes (a clear button, a reset, a prefill). A caller that
 * rejects a keystroke by leaving `value` unchanged is not seen, so limits go through `maxLength`.
 */
export interface ShownValue {
  /** The last `value` prop seen. */
  seen: string | undefined;
  /** The text the field shows. */
  shown: string | undefined;
}

/** The state after a render with `value`: a changed prop replaces the shown text. */
export function syncShown(state: ShownValue, value: string | undefined): ShownValue {
  return value === state.seen ? state : { seen: value, shown: value };
}

/** The state after the keyboard changes the text. */
export function typedShown(state: ShownValue, text: string): ShownValue {
  return state.shown === text ? state : { seen: state.seen, shown: text };
}

/**
 * `value` and `onChangeText` for a `TextInput`, showing typed text at once. An uncontrolled field
 * (no `value`) is passed through unchanged.
 */
export function useShownValue(
  value: string | undefined,
  onChangeText: ((text: string) => void) | undefined
): { value: string | undefined; onChangeText: ((text: string) => void) | undefined } {
  const [state, setState] = useState<ShownValue>({ seen: value, shown: value });
  const synced = syncShown(state, value);
  // Adjusting state while rendering (React's "storing information from previous renders").
  if (synced !== state) setState(synced);

  const onTyped = useCallback(
    (text: string) => {
      setState((s) => typedShown(s, text));
      onChangeText?.(text);
    },
    [onChangeText]
  );

  if (value === undefined) return { value, onChangeText };
  return { value: synced.shown, onChangeText: onTyped };
}
