import { cn } from '@lendshelf/core/lib/utils';
import * as SwitchPrimitives from '@rn-primitives/switch';
import { Platform, View } from 'react-native';

function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitives.Root>) {
  return (
    <SwitchPrimitives.Root
      className={cn(
        'flex h-[1.15rem] w-8 shrink-0 flex-row items-center rounded-full border border-transparent shadow-sm shadow-black/5',
        Platform.select({
          web: 'peer inline-flex outline-none transition-all focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed',
        }),
        // Off track: neutral-500 (#737373), not `bg-input`. Against the page it is 4.7:1 (light)
        // and 4.2:1 (dark), and the thumb on it 4.7:1 / 4.6:1, so an off switch stays visible
        // (WCAG 1.4.11). `bg-input` was 1.3:1 and the white thumb vanished into it.
        props.checked ? 'bg-primary' : 'bg-neutral-500',
        props.disabled && 'opacity-50',
        className
      )}
      {...props}
    >
      <SwitchPrimitives.Thumb
        className={cn(
          'size-4 rounded-full bg-background transition-transform',
          Platform.select({
            web: 'pointer-events-none block ring-0',
          }),
          props.checked
            ? 'translate-x-3.5 dark:bg-primary-foreground'
            : 'translate-x-0 dark:bg-foreground'
        )}
      />
    </SwitchPrimitives.Root>
  );
}

export { Switch, SwitchIndicator };

/**
 * The look of a Switch with nothing to press: for rows that are themselves the switch
 * (`accessibilityRole="switch"` on the row). A real Switch inside such a row was still a
 * separate 32 × 18 dp control to Android's accessibility checks.
 */
function SwitchIndicator({ checked, disabled }: { checked: boolean; disabled?: boolean }) {
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      className={cn(
        'h-[1.15rem] w-8 shrink-0 flex-row items-center rounded-full border border-transparent shadow-sm shadow-black/5',
        checked ? 'bg-primary' : 'bg-neutral-500',
        disabled && 'opacity-50'
      )}
    >
      <View
        className={cn(
          'size-4 rounded-full bg-background',
          checked
            ? 'translate-x-3.5 dark:bg-primary-foreground'
            : 'translate-x-0 dark:bg-foreground'
        )}
      />
    </View>
  );
}
