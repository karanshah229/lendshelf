import { View } from 'react-native';

import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { Text } from '@/components/ui/text';
import { TermsSections, TermsSummary } from '@/features/terms/terms-text';
import { TERMS_UPDATED } from '@lendshelf/core/features/terms/terms';

/** The terms of use the user accepted at sign-in, to read again (Me › Terms of use). */
export default function TermsScreen() {
  return (
    <Screen header={<ScreenHeader title="Terms of use" />} className="gap-4" focusableScroll>
      <View className="gap-2 px-1">
        <Text className="text-2xl font-bold tracking-tight" role="heading">
          Terms of use
        </Text>
        <Text className="text-sm leading-6 text-muted-foreground">
          Last updated {TERMS_UPDATED}.
        </Text>
      </View>
      <TermsSummary />
      <View className="px-1">
        <TermsSections />
      </View>
    </Screen>
  );
}
