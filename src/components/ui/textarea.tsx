import { fieldAccessibilityLabel } from '@/components/ui/field-label';
import { useShownValue } from '@/components/ui/shown-value';
import { cn } from '@lendshelf/core/lib/utils';
import { Platform, TextInput } from 'react-native';

function Textarea({
  className,
  multiline = true,
  numberOfLines = Platform.select({ web: 2, native: 8 }), // On web, numberOfLines also determines initial height. On native, it determines the maximum height.
  placeholderClassName,
  value,
  onChangeText,
  errorText,
  ...props
}: React.ComponentProps<typeof TextInput> &
  React.RefAttributes<TextInput> & {
    /** The field's current error; read with the field (WCAG 3.3.1). Show it with FieldError. */
    errorText?: string | null | false;
  }) {
  const shown = useShownValue(value, onChangeText);
  return (
    <TextInput
      className={cn(
        'flex min-h-16 w-full flex-row rounded-md border border-input bg-transparent px-3 py-2 text-base text-foreground shadow-sm shadow-black/5 dark:bg-input/30 md:text-sm',
        Platform.select({
          web: 'aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive field-sizing-content resize-y outline-none transition-[color,box-shadow] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed',
        }),
        props.editable === false && 'opacity-50',
        className
      )}
      placeholderClassName={cn('text-muted-foreground', placeholderClassName)}
      multiline={multiline}
      numberOfLines={numberOfLines}
      textAlignVertical="top"
      accessibilityHint={errorText || undefined}
      {...props}
      accessibilityLabel={fieldAccessibilityLabel(props)}
      value={shown.value}
      onChangeText={shown.onChangeText}
    />
  );
}

export { Textarea };
