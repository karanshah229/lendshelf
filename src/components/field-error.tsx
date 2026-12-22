/**
 * A field's error message, announced when it appears or changes (WCAG 3.3.1, 4.1.3). Android
 * reads the polite live region; iOS has no live regions, so it is announced there. The wrapper
 * stays mounted (no height when empty) so a new error is a change Android notices. Pass the same
 * text as the field's `errorText`, so focusing the field reads it too.
 */
import { useEffect } from 'react';
import { Platform, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { announce } from '@/lib/a11y';
import { cn } from '@lendshelf/core/lib/utils';

export function FieldError({
  children,
  className,
}: {
  children?: string | null | false;
  className?: string;
}) {
  const message = children || null;
  useEffect(() => {
    if (message && Platform.OS === 'ios') announce(message);
  }, [message]);
  return (
    <View accessibilityLiveRegion="polite" className="shrink">
      {message ? (
        <Text className={cn('text-sm text-destructive', className)}>{message}</Text>
      ) : null}
    </View>
  );
}
