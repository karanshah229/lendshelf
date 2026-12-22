import { Tabs } from 'expo-router/js-tabs';
import {
  ArrowLeftRight,
  House,
  Library,
  Search,
  UserRound,
  type LucideIcon,
} from 'lucide-react-native';
import type { ColorValue } from 'react-native';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { needsYouBadge } from '@lendshelf/core/features/loans/needs-you';
import { useNeedsYou } from '@lendshelf/core/features/loans/use-needs-you';
import { focusSearch, onTabChange } from '@lendshelf/core/features/search/search-focus';
import { TourTarget } from '@/features/tour/tour-target';
import type { TourTargetId } from '@lendshelf/core/features/tour/tour';
import { THEME } from '@/lib/theme';

/** The tour's hole around a tab icon also takes in its label below. */
const TAB_PAD = { top: 8, bottom: 24, left: 22, right: 22 };

function tabIcon(icon: LucideIcon, tourId: TourTargetId) {
  const TabIcon = ({
    color,
    size,
    focused,
  }: {
    color: ColorValue;
    size: number;
    focused: boolean;
  }) => {
    const Lucide = icon;
    return (
      <TourTarget id={tourId} pad={TAB_PAD}>
        <Lucide color={String(color)} size={size - 2} strokeWidth={focused ? 2.25 : 1.75} />
      </TourTarget>
    );
  };
  return TabIcon;
}

export default function TabsLayout() {
  const { colorScheme } = useColorScheme();
  const t = THEME[colorScheme];
  // One badge in the app: the number of Needs-you cards (F5).
  const { cards } = useNeedsYou();

  return (
    <Tabs
      // Leaving Browse for another tab empties its search (see useBrowseReset).
      screenListeners={{
        state: (e) => {
          const state = (e.data as { state?: { index: number; routes: { name: string }[] } }).state;
          if (state) onTabChange(state.routes[state.index]?.name);
        },
      }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.foreground,
        tabBarInactiveTintColor: t.mutedForeground,
        tabBarStyle: { backgroundColor: t.background, borderTopColor: t.border },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '500' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Home', tabBarIcon: tabIcon(House, 'tab-home') }}
      />
      <Tabs.Screen
        name="my-books"
        options={{ title: 'My books', tabBarIcon: tabIcon(Library, 'tab-my-books') }}
      />
      <Tabs.Screen
        name="search"
        // Browse: search plus your circle's books (route stays /search for older links).
        options={{ title: 'Browse', tabBarIcon: tabIcon(Search, 'tab-search') }}
        // Tapping Browse while already on it puts the cursor in the search box.
        listeners={({ navigation }) => ({
          tabPress: () => {
            if (navigation.isFocused()) focusSearch();
          },
        })}
      />
      <Tabs.Screen
        name="loans"
        options={{
          title: 'Loans',
          tabBarIcon: tabIcon(ArrowLeftRight, 'tab-loans'),
          tabBarBadge: needsYouBadge(cards),
          tabBarAccessibilityLabel: cards.length
            ? `Loans, ${cards.length} need${cards.length === 1 ? 's' : ''} you`
            : 'Loans',
          // The light-theme red in both themes: white on it is 6.5:1 (the dark red is 3.9:1).
          tabBarBadgeStyle: {
            backgroundColor: THEME.light.destructive,
            color: '#fff',
            fontSize: 10,
          },
        }}
      />
      <Tabs.Screen name="me" options={{ title: 'Me', tabBarIcon: tabIcon(UserRound, 'tab-me') }} />
    </Tabs>
  );
}
