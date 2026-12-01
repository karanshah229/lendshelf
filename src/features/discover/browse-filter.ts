import { router } from 'expo-router';
import { create } from 'zustand';

/** The lists on the Browse tab, picked with the chips under "Your circle". */
export type BrowseFilter = 'available' | 'new' | 'popular';

export const BROWSE_FILTERS: { value: BrowseFilter; label: string }[] = [
  { value: 'available', label: 'Available now' },
  { value: 'new', label: 'New this week' },
  { value: 'popular', label: 'Popular' },
];

/** The chosen list; Home's "See all" links set it before opening the tab. */
export const useBrowseFilter = create<{ filter: BrowseFilter }>()(() => ({
  filter: 'available',
}));

export function setBrowseFilter(filter: BrowseFilter): void {
  useBrowseFilter.setState({ filter });
}

/** "See all" on Home: open the Browse tab on that list. */
export function openBrowse(filter: BrowseFilter): void {
  setBrowseFilter(filter);
  router.navigate('/search');
}
