import type { LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@lendshelf/core/lib/utils';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
}

export interface SegmentedControlProps<T extends string> {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange(value: T): void;
  className?: string;
  size?: 'sm' | 'default';
}

/**
 * shadcn-style tabs list: muted track with the active segment filled.
 *
 * Accessibility (UX §F8):
 * - The active segment is filled with primary (17.9:1 to the track). A raised white segment on
 *   the muted track was 1.1:1, so which tab is on could not be seen (WCAG 1.4.11).
 * - Each segment is at least 48 dp tall (`min-h-12`), and the track has no fixed height, so labels
 *   wrap and the control grows at 200 % font instead of clipping.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className,
  size = 'default',
}: SegmentedControlProps<T>) {
  return (
    <View
      accessibilityRole="tablist"
      className={cn('flex-row rounded-lg bg-muted p-[3px]', className)}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(o.value)}
            className={cn(
              'min-h-12 flex-1 flex-row items-center justify-center gap-1.5 rounded-md px-2 py-1',
              active ? 'bg-primary shadow-sm shadow-black/10' : 'active:bg-accent'
            )}
          >
            {o.icon ? (
              <Icon
                as={o.icon}
                size={size === 'sm' ? 14 : 16}
                className={active ? 'text-primary-foreground' : 'text-muted-foreground'}
              />
            ) : null}
            <Text
              className={cn(
                'shrink text-center font-medium',
                size === 'sm' ? 'text-xs' : 'text-sm',
                active ? 'text-primary-foreground' : 'text-muted-foreground'
              )}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
