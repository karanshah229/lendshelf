import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import { TERMS_SECTIONS, TERMS_SUMMARY } from '@lendshelf/core/features/terms/terms';

/** The short summary, in a highlighted box above the full terms. */
export function TermsSummary() {
  return (
    <View className="gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-4">
      <Text role="heading" className="text-base font-semibold">
        In short
      </Text>
      {TERMS_SUMMARY.map((line) => (
        <View key={line} className="flex-row gap-2 pl-1">
          <Text className="text-sm leading-6">•</Text>
          <Text className="flex-1 text-sm leading-6">{line}</Text>
        </View>
      ))}
    </View>
  );
}

/** Every section of the terms of use, each with a heading. */
export function TermsSections() {
  return (
    <View className="gap-5">
      {TERMS_SECTIONS.map((section) => (
        <View key={section.heading} className="gap-2">
          <Text role="heading" className="text-base font-semibold">
            {section.heading}
          </Text>
          {section.paragraphs.map((p) => (
            <Text key={p} className="text-sm leading-6 text-muted-foreground">
              {p}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}
