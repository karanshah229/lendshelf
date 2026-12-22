import { Icon } from '@/components/ui/icon';
import { PressableLabel, TextClassContext } from '@/components/ui/text';
import { toggleVariants } from '@/components/ui/toggle';
import { cn } from '@lendshelf/core/lib/utils';
import * as ToggleGroupPrimitive from '@rn-primitives/toggle-group';
import type { VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { Platform } from 'react-native';

const ToggleGroupContext = React.createContext<VariantProps<typeof toggleVariants> | null>(null);

function ToggleGroup({
  className,
  variant,
  size,
  children,
  ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Root> & VariantProps<typeof toggleVariants>) {
  return (
    <ToggleGroupPrimitive.Root
      className={cn(
        'flex flex-row items-center rounded-md shadow-none',
        Platform.select({ web: 'w-fit' }),
        variant === 'outline' && 'shadow-sm shadow-black/5',
        className
      )}
      {...(Platform.OS === 'web' && props.type === 'single'
        ? { role: 'radiogroup' as const }
        : null)}
      {...props}
    >
      <ToggleGroupContext.Provider value={{ variant, size }}>
        {children}
      </ToggleGroupContext.Provider>
    </ToggleGroupPrimitive.Root>
  );
}

function useToggleGroupContext() {
  const context = React.useContext(ToggleGroupContext);
  if (context === null) {
    throw new Error(
      'ToggleGroup compound components cannot be rendered outside the ToggleGroup component'
    );
  }
  return context;
}

function ToggleGroupItem({
  className,
  children,
  variant,
  size,
  isFirst,
  isLast,
  ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Item> &
  VariantProps<typeof toggleVariants> & {
    isFirst?: boolean;
    isLast?: boolean;
  }) {
  const context = useToggleGroupContext();
  const { value, type } = ToggleGroupPrimitive.useRootContext();
  // The selected item is filled (primary, 17.9:1), not `bg-accent` (1.1:1 to the page), so which
  // one is on can be seen (WCAG 1.4.11), like the chips.
  const selected = ToggleGroupPrimitive.utils.getIsSelected(value, props.value);

  return (
    <TextClassContext.Provider
      value={cn(
        'text-sm text-foreground font-medium',
        selected
          ? 'text-primary-foreground'
          : Platform.select({ web: 'group-hover:text-muted-foreground' })
      )}
    >
      <PressableLabel>
        <ToggleGroupPrimitive.Item
          className={cn(
            toggleVariants({
              variant: context.variant || variant,
              size: context.size || size,
            }),
            props.disabled && 'opacity-50',
            selected && 'border-primary bg-primary active:bg-primary/90',
            // The outline variant's web hover (bg-accent) would wash out the filled item's white text.
            selected && Platform.select({ web: 'hover:bg-primary/90' }),
            'min-w-0 shrink-0 rounded-none shadow-none',
            isFirst && 'rounded-l-md',
            isLast && 'rounded-r-md',
            (context.variant === 'outline' || variant === 'outline') && 'border-l-0',
            (context.variant === 'outline' || variant === 'outline') && isFirst && 'border-l',
            Platform.select({
              web: 'flex-1 focus:z-10 focus-visible:z-10',
            }),
            className
          )}
          // On the web the primitive marks single-choice items aria-checked but role=button (axe
          // aria-allowed-attr); native already uses radio.
          {...(Platform.OS === 'web' && type === 'single' ? { role: 'radio' as const } : null)}
          {...props}
        >
          {children}
        </ToggleGroupPrimitive.Item>
      </PressableLabel>
    </TextClassContext.Provider>
  );
}

function ToggleGroupIcon({ className, ...props }: React.ComponentProps<typeof Icon>) {
  const textClass = React.useContext(TextClassContext);
  return <Icon className={cn('size-4 shrink-0', textClass, className)} {...props} />;
}

export { ToggleGroup, ToggleGroupIcon, ToggleGroupItem };
