import { Star } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { cn } from '@lendshelf/core/lib/utils';
import type { Rating } from '@lendshelf/core/types/model';

import { starFills } from '@lendshelf/core/features/reviews/review-logic';

/**
 * Star colours (WCAG 1.4.11: a rating shown only as stars must be seen at 3:1).
 * - Filled: amber-600 in light (3.2:1 on white; amber-500 was 2.2:1), amber-500 in dark (9.2:1).
 * - Empty: an outline in muted-foreground (4.7:1 light, 7.9:1 dark), not a faint grey fill, so an
 *   empty star still reads as a star and differs from a filled one by shape as well as colour.
 */
const FILLED = 'text-amber-600 dark:text-amber-500';
const EMPTY = 'text-muted-foreground';

/** Read-only star row; supports half stars for averages. */
export function Stars({
  value,
  size = 14,
  className,
}: {
  value: number;
  size?: number;
  className?: string;
}) {
  const fills = starFills(value);
  return (
    <View
      className={cn('flex-row items-center gap-0.5', className)}
      accessibilityRole="image"
      accessibilityLabel={`${value} out of 5 stars`}
    >
      {fills.map((fill, i) => (
        <View key={i} style={{ width: size, height: size }}>
          <Icon
            as={Star}
            size={size}
            className={cn('absolute', EMPTY)}
            fill="transparent"
            strokeWidth={1.5}
          />
          {fill > 0 ? (
            <View
              className="absolute left-0 top-0 h-full overflow-hidden"
              style={{ width: fill === 1 ? size : size / 2 }}
            >
              <Icon as={Star} size={size} className={FILLED} fill="currentColor" strokeWidth={0} />
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
}

/** Interactive 1–5 star picker. */
export function StarPicker({
  value,
  onChange,
  size = 40,
  disabled,
}: {
  value: number;
  onChange(rating: Rating): void;
  size?: number;
  disabled?: boolean;
}) {
  return (
    // Each star is a real 48 dp box (Android's checks ignore hitSlop, F8).
    <View className="flex-row items-center" accessibilityRole="radiogroup">
      {([1, 2, 3, 4, 5] as const).map((n) => {
        const on = n <= value;
        return (
          <Pressable
            key={n}
            onPress={() => onChange(n)}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityState={{ checked: n === value }}
            accessibilityLabel={`${n} ${n === 1 ? 'star' : 'stars'}`}
            className="size-12 items-center justify-center active:scale-90"
          >
            <Icon
              as={Star}
              size={size}
              strokeWidth={1.5}
              className={on ? FILLED : EMPTY}
              fill={on ? 'currentColor' : 'transparent'}
            />
          </Pressable>
        );
      })}
    </View>
  );
}
