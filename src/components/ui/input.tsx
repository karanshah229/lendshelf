import { fieldAccessibilityLabel } from '@/components/ui/field-label';
import { useShownValue } from '@/components/ui/shown-value';
import { cn } from '@lendshelf/core/lib/utils';
import { Platform, TextInput } from 'react-native';

/** A text field; it shows typed text at once, even inside a dialog (see `useShownValue`). */
function Input({
  className,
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
        // min-h, not h: at 200 % font the text needs more than 40 dp (WCAG 1.4.4); 48 dp target.
        'flex min-h-12 w-full min-w-0 flex-row items-center rounded-md border border-input bg-background px-3 py-2 text-base leading-5 text-foreground shadow-sm shadow-black/5 dark:bg-input/30',
        props.editable === false &&
          cn(
            'opacity-50',
            Platform.select({ web: 'disabled:pointer-events-none disabled:cursor-not-allowed' })
          ),
        Platform.select({
          web: cn(
            'outline-none transition-[color,box-shadow] selection:bg-primary selection:text-primary-foreground placeholder:text-muted-foreground md:text-sm',
            'focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50',
            'aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive'
          ),
          // Full muted colour: at 50 % the placeholder was 2:1, and in search boxes it is the only label.
          native: 'placeholder:text-muted-foreground',
        }),
        className
      )}
      accessibilityHint={errorText || undefined}
      {...props}
      accessibilityLabel={fieldAccessibilityLabel(props)}
      value={shown.value}
      onChangeText={shown.onChangeText}
    />
  );
}

export { Input };
