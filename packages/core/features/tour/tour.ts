/**
 * The feature tour, spotlight style: it walks across the real screens, dimming everything except
 * one tab or button at a time with a short tip. Shown once after onboarding (Find your people →
 * Home → tour) and any time from Me › Take the tour. Unlike setup, it can be replayed.
 *
 * Each step names a target that a screen registers with <TourTarget id=…> and the route to open
 * first so the target is on screen.
 */
import type { AppPath } from '../../platform';
import { create } from 'zustand';

export type TourTargetId =
  'tab-home' | 'tab-my-books' | 'add-book' | 'tab-search' | 'tab-loans' | 'tab-me';

export interface TourStep {
  target: TourTargetId;
  route: AppPath;
  title: string;
  body: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    target: 'tab-home',
    route: '/',
    title: 'Home',
    body: 'Requests, due dates and anything else that needs you show up here first, then wishlist books you can borrow and what’s new in your circle.',
  },
  {
    target: 'tab-my-books',
    route: '/my-books',
    title: 'My books',
    body: 'Every book you own, as a list or a grid, with who has each one right now.',
  },
  {
    target: 'add-book',
    route: '/my-books',
    title: 'Add a book',
    body: 'Scan the barcode, search by title, or type it in. Your circle can then ask to borrow it.',
  },
  {
    target: 'tab-search',
    route: '/search',
    title: 'Browse',
    body: 'Search for any book: your circle’s first, then the rest. See who’s in your circle and what’s free to borrow. Tap the heart to add a book to your wishlist.',
  },
  {
    target: 'tab-loans',
    route: '/loans',
    title: 'Loans',
    body: 'Requests to answer, what you’ve lent and borrowed, what’s due, and your loan history. The red badge counts what needs you.',
  },
  {
    target: 'tab-me',
    route: '/me',
    title: 'Me',
    body: 'Your profile, circle, wishlist, reading and collections, and settings. You can replay this tour from here any time.',
  },
];

/** Dismissed-store key: the tour was shown (finished or skipped) for this account on this device. */
export const tourSeenKey = (uid: string) => `tour:${uid}`;

/** What a target needs: its place on screen (a View's measureInWindow). */
export interface Measurable {
  measureInWindow(cb: (x: number, y: number, w: number, h: number) => void): void;
}

/** Extra room around a target, so a tab icon's hole also takes in its label. */
export interface TourPad {
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
}

interface TourState {
  /** Index into TOUR_STEPS while the tour runs; null when it isn't running. */
  step: number | null;
  targets: Partial<Record<TourTargetId, { view: Measurable; pad?: TourPad }>>;
  start(): void;
  go(step: number): void;
  stop(): void;
  register(id: TourTargetId, view: Measurable | null, pad?: TourPad): void;
}

export const useTourStore = create<TourState>()((set) => ({
  step: null,
  targets: {},
  start: () => set({ step: 0 }),
  go: (step) => set({ step }),
  stop: () => set({ step: null }),
  register: (id, view, pad) =>
    set((s) => {
      const targets = { ...s.targets };
      if (view) targets[id] = { view, pad };
      else delete targets[id];
      return { targets };
    }),
}));
