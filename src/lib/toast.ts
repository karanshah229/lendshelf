/**
 * Toasts (sonner-native). The `<Toaster />` is mounted once in the root layout.
 *
 *   import { toast, toastError } from '@/lib/toast';
 *   toast.success('Request sent');
 *   try { ... } catch (e) { toastError(e) }
 *
 * Toasts only repeat what is already visible inline (UX §F4, §F8). They are read out by screen
 * readers: sonner's live region covers Android and web; on iOS (no live regions) each toast is
 * also announced through VoiceOver. A toast with an action button stays until it is used or
 * closed (WCAG 2.2.1): someone using TalkBack needs time to reach the button.
 */
import { X } from 'lucide-react-native';
import { createElement } from 'react';
import { Platform, Pressable } from 'react-native';
import { toast as sonner } from 'sonner-native';

import { announce, sentences } from '@/lib/a11y';
import { errorMessage, isNetworkError } from '@lendshelf/core/lib/errors';

function say(title: unknown, options?: { description?: unknown }) {
  if (Platform.OS !== 'ios' || typeof title !== 'string') return;
  const description = typeof options?.description === 'string' ? options.description : null;
  announce(sentences([title, description]));
}

type Variant = 'success' | 'error' | 'warning' | 'info';
type Options = {
  description?: unknown;
  action?: unknown;
  duration?: number;
  id?: string | number;
  close?: unknown;
};

let nextId = 0;

/**
 * Every toast gets a close button with a name and a 48 dp target. sonner's own close button has
 * no label (TalkBack read "button"; Accessibility Scanner: "item may not have a label"), so it is
 * replaced through the `close` option, which needs the toast's id to dismiss it.
 */
function closeButton(id: string | number) {
  return createElement(
    Pressable,
    {
      onPress: () => sonner.dismiss(id),
      accessibilityRole: 'button',
      accessibilityLabel: 'Dismiss',
      style: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
    },
    createElement(X, { size: 18, color: '#737373' })
  );
}

/** No timer while the toast offers an action; a named close button on every toast. */
function untimedWithAction<O extends Options | undefined>(options: O): O {
  const id = options?.id ?? `lendshelf-toast-${++nextId}`;
  return {
    ...options,
    id,
    close: options?.close ?? closeButton(id),
    ...(options?.action ? { duration: Infinity } : {}),
  } as O;
}

function wrap<K extends Variant>(kind: K): (typeof sonner)[K] {
  const fn = sonner[kind] as (title: string, options?: Options) => unknown;
  return ((title: string, options?: Options) => {
    say(title, options);
    return fn(title, untimedWithAction(options));
  }) as (typeof sonner)[K];
}

const plain = ((title: string, options?: Options) => {
  say(title, options);
  return (sonner as unknown as (t: string, o?: unknown) => unknown)(
    title,
    untimedWithAction(options)
  );
}) as unknown as typeof sonner;

export const toast: typeof sonner = Object.assign(plain, sonner, {
  success: wrap('success'),
  error: wrap('error'),
  warning: wrap('warning'),
  info: wrap('info'),
});

/**
 * Shows a user-friendly error toast for any thrown value (never a raw code, QA B3). Pass
 * `retry` to offer a Retry button when the call didn't reach the server (F4: toast + Retry
 * for network errors).
 */
export function toastError(e: unknown, fallback?: string, opts: { retry?: () => void } = {}) {
  const message = errorMessage(e, fallback);
  if (opts.retry && isNetworkError(e)) {
    const retry = opts.retry;
    toast.error(message, { action: { label: 'Retry', onClick: () => retry() } });
    return;
  }
  toast.error(message);
}
