import { router } from 'expo-router';

import type { BrowseList } from '@/features/discover/browse-list';

/** "See all" on Home and the Browse tab: push the full list page (/browse/available…). */
export function openBrowseList(list: BrowseList): void {
  router.push({ pathname: '/browse/[list]', params: { list } });
}
