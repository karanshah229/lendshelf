import { Platform } from 'react-native';

type LabelProps = {
  accessibilityLabel?: string;
  placeholder?: string;
  'aria-labelledby'?: string;
};

/**
 * The spoken label for a text field. On Android a field's content description is read instead
 * of what is typed in it (Accessibility Scanner: "editable item has a content description"), so
 * when the field already has a name, from its placeholder (read as the hint) or a visible label
 * (`aria-labelledby`), the label is dropped there. Elsewhere it is kept.
 */
export function fieldAccessibilityLabel(props: LabelProps): string | undefined {
  if (Platform.OS !== 'android') return props.accessibilityLabel;
  return props.placeholder || props['aria-labelledby'] ? undefined : props.accessibilityLabel;
}
