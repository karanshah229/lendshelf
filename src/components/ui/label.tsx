import { cn } from '@lendshelf/core/lib/utils';
import * as LabelPrimitive from '@rn-primitives/label';
import { Platform, View } from 'react-native';

function Label({
  className,
  onPress,
  onLongPress,
  onPressIn,
  onPressOut,
  disabled,
  ...props
}: React.ComponentProps<typeof LabelPrimitive.Text>) {
  // Without a press handler a label is just text on native. The primitive's root is a Pressable,
  // which Android reported as a 20 dp tap target (Accessibility Scanner) that did nothing.
  if (Platform.OS !== 'web' && !onPress && !onLongPress) {
    return (
      <View className={cn('flex-row items-center gap-2', disabled && 'opacity-50')}>
        <LabelPrimitive.Text
          className={cn('text-sm font-medium text-foreground', className)}
          {...props}
        />
      </View>
    );
  }
  return (
    <LabelPrimitive.Root
      className={cn(
        'flex select-none flex-row items-center gap-2',
        Platform.select({
          web: 'cursor-default leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-50 group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50',
        }),
        disabled && 'opacity-50'
      )}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      disabled={disabled}
    >
      <LabelPrimitive.Text
        className={cn(
          'text-sm font-medium text-foreground',
          Platform.select({ web: 'leading-none' }),
          className
        )}
        {...props}
      />
    </LabelPrimitive.Root>
  );
}

export { Label };
