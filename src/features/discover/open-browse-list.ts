import type { BrowseList } from '@/features/discover/browse-list';
import { platform } from '@/platform';

/** "See all" on Home and the Browse tab: push the full list page (/browse/available…). */
export function openBrowseList(list: BrowseList): void {
  platform().navigate(`/browse/${list}`, 'push');
}
