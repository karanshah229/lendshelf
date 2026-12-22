import { useCallback, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import {
  useTourStore,
  type Measurable,
  type TourPad,
  type TourTargetId,
} from '@lendshelf/core/features/tour/tour';

/** Marks something the spotlight tour can point at. Renders a plain wrapper View. */
export function TourTarget({
  id,
  pad,
  style,
  children,
}: {
  id: TourTargetId;
  pad?: TourPad;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const ref = useCallback(
    (view: Measurable | null) => useTourStore.getState().register(id, view, pad),
    // pad is a literal at each call site; re-registering on every render is pointless.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id]
  );
  return (
    <View ref={ref} collapsable={false} style={style}>
      {children}
    </View>
  );
}
