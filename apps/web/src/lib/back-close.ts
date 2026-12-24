/**
 * The system Back button closes an open dialog or sheet instead of leaving the page (Android,
 * where Back is a button or a gesture, and in an installed app it would otherwise close the
 * app on the first page; it works the same in any browser tab).
 *
 * Opening a dialog adds a history entry for the same page, marked with the dialog's id; Back
 * removes it and closes the dialog. Closing the dialog another way (Esc, Cancel, the X) removes
 * the entry again, unless the dialog opened another page: then the entry stays behind the new
 * page and is skipped when Back reaches it.
 *
 * The router sees Back onto the same page as a navigation to where it already is, which
 * changes nothing on screen; marked entries keep the router's own state, so its history index
 * and scroll positions stay right.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

const KEY = 'lendshelfDialogs';
const prefix = Math.random().toString(36).slice(2, 8);
let counter = 0;

/** Dialogs whose entry is in history, with how to close each. */
const open = new Map<string, () => void>();
/** A history.go of ours is under way; its popstate hasn't arrived yet. */
let traversing = false;
let listening = false;
let syncQueued = false;

let isNavigating: () => boolean = () => false;

/** The app tells us when the router is mid-navigation, so we never undo a page change. */
export function setNavigationProbe(probe: () => boolean): void {
  isNavigating = probe;
}

function idsOf(state: unknown): string[] {
  if (typeof state !== 'object' || state === null) return [];
  const ids = (state as Record<string, unknown>)[KEY];
  return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
}

/** How many entries at the top of history belong to dialogs that are no longer open. */
function staleEntries(ids: string[]): number {
  let n = 0;
  for (let i = ids.length - 1; i >= 0 && !open.has(ids[i]!); i--) n++;
  return n;
}

function goBack(n: number): void {
  traversing = true;
  window.history.go(-n);
  // If the browser ignores it (start of history), don't wait forever.
  setTimeout(() => {
    traversing = false;
  }, 1000);
}

function onPopState(e: PopStateEvent): void {
  traversing = false;
  const ids = idsOf(e.state);
  // Back (or the router going back) removed these dialogs' entries: close them.
  for (const [id, close] of [...open]) {
    if (!ids.includes(id)) {
      open.delete(id);
      close();
    }
  }
  // Landed on entries left by dialogs that are gone (one opened a page, or the page reloaded).
  const stale = staleEntries(ids);
  if (stale > 0) goBack(stale);
}

function listen(): void {
  if (listening) return;
  listening = true;
  window.addEventListener('popstate', onPopState);
}

/** Removes entries of closed dialogs from the top of history, once the current click is done. */
function queueSync(): void {
  if (syncQueued) return;
  syncQueued = true;
  setTimeout(() => {
    syncQueued = false;
    if (traversing || isNavigating()) return;
    const stale = staleEntries(idsOf(window.history.state));
    if (stale > 0) goBack(stale);
  }, 0);
}

function pushEntry(close: () => void): string {
  listen();
  counter += 1;
  const id = `${prefix}-${counter}`;
  const current: unknown = window.history.state;
  const base = typeof current === 'object' && current !== null ? current : {};
  window.history.pushState({ ...base, [KEY]: [...idsOf(current), id] }, '');
  open.set(id, close);
  return id;
}

function releaseEntry(id: string): void {
  // Already gone: Back closed it.
  if (!open.delete(id)) return;
  queueSync();
}

/**
 * While `isOpen`, Back calls `close` instead of leaving the page. Used by the Dialog,
 * AlertDialog and Sheet wrappers, so every dialog gets it.
 */
export function useCloseOnBack(isOpen: boolean, close: () => void): void {
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    const id = pushEntry(() => closeRef.current());
    return () => releaseEntry(id);
  }, [isOpen]);
}

interface OpenProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/**
 * A Radix Root's open state, controlled or not, closed by Back. Spread the result onto the Root:
 *
 *   <DialogPrimitive.Root {...props} {...useBackClosable(props)} />
 */
export function useBackClosable({ open, defaultOpen, onOpenChange }: OpenProps): {
  open: boolean;
  onOpenChange: (open: boolean) => void;
} {
  const [inner, setInner] = useState(defaultOpen ?? false);
  const controlled = open !== undefined;
  const isOpen = controlled ? open : inner;
  const change = useCallback(
    (next: boolean) => {
      if (!controlled) setInner(next);
      onOpenChange?.(next);
    },
    [controlled, onOpenChange]
  );
  useCloseOnBack(isOpen, () => change(false));
  return { open: isOpen, onOpenChange: change };
}

/** For tests: forget every open dialog. */
export function resetBackClose(): void {
  open.clear();
  traversing = false;
  syncQueued = false;
}
