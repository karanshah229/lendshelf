import { View } from 'react-native';

import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';

import { BrowseHome } from '@/features/discover/BrowseHome';
import { BookSearch } from '@/features/search/BookSearch';
import { useBrowseReset, useSearchFocus } from '@lendshelf/core/features/search/search-focus';

/**
 * Browse tab (route /search, so older links and "Find a book" still land here): the
 * "Does anyone have…?" search, and while nothing is typed, your circle and its books.
 */
export default function BrowseScreen() {
  const focusToken = useSearchFocus((s) => s.token);
  const resetToken = useBrowseReset((s) => s.token);
  return (
    <Screen safeBottom={false} header={<ScreenHeader large title="Browse" className="pb-1" />}>
      <View className="w-full max-w-2xl self-center">
        <BookSearch focusToken={focusToken} resetToken={resetToken} idle={<BrowseHome />} />
      </View>
    </Screen>
  );
}
