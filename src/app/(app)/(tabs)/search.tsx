import { Search } from 'lucide-react-native';
import { View } from 'react-native';

import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';

import { BookSearch } from '@/features/search/BookSearch';
import { useSearchFocus } from '@/features/search/search-focus';

/** Search tab: the same "Does anyone have…?" search as on Home, one tap away. */
export default function SearchScreen() {
  const focusToken = useSearchFocus((s) => s.token);
  return (
    <Screen safeBottom={false} header={<ScreenHeader large title="Search" className="pb-1" />}>
      <View className="w-full max-w-2xl self-center">
        <BookSearch
          focusToken={focusToken}
          idle={
            <EmptyState
              icon={Search}
              title="Find a book"
              description="Search your circle’s books by title or author. If no one has it, you’ll see what the catalogue has."
            />
          }
        />
      </View>
    </Screen>
  );
}
