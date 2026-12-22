import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { TOUR_STEPS, tourSeenKey, useTourStore } from '@lendshelf/core/features/tour/tour';
import { useAuth } from '@lendshelf/core/hooks/use-auth';
import { announce } from '@/lib/a11y';
import { useDismissedStore } from '@lendshelf/core/stores/dismissed';

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const DIM = 'rgba(0,0,0,0.62)';
const TIP_GAP = 12;

/**
 * The spotlight overlay: dims the app around the current step's target and shows a tip card
 * beside it. Mounted once in the signed-in layout; idle (renders nothing) until the tour starts.
 */
export function SpotlightTour() {
  const step = useTourStore((s) => s.step);
  const target = useTourStore((s) =>
    s.step === null ? undefined : s.targets[TOUR_STEPS[s.step]!.target]
  );
  const { user } = useAuth();
  const { width, height } = useWindowDimensions();
  // The hole for the step it was measured on: a new step starts with none until measured.
  const [measured, setMeasured] = useState<{ step: number; rect: Rect } | null>(null);
  const rect = measured && measured.step === step ? measured.rect : null;

  const current = step === null ? null : TOUR_STEPS[step]!;

  // Seen as soon as it starts: skipping must not bring it back.
  useEffect(() => {
    if (step !== null && user) useDismissedStore.getState().dismiss(tourSeenKey(user.uid));
  }, [step, user]);

  // Open the step's screen first, then measure its target once it has laid out.
  useEffect(() => {
    if (!current) return;
    router.navigate(current.route as Href);
  }, [current]);

  useEffect(() => {
    if (!current || !target) return;
    let cancelled = false;
    const measure = () =>
      target.view.measureInWindow((x, y, w, h) => {
        if (cancelled || !w || !h) return;
        const p = target.pad ?? {};
        setMeasured({
          step: step!,
          rect: {
            x: x - (p.left ?? 6),
            y: y - (p.top ?? 6),
            w: w + (p.left ?? 6) + (p.right ?? 6),
            h: h + (p.top ?? 6) + (p.bottom ?? 6),
          },
        });
        announce(`${current.title}. ${current.body}`);
      });
    // A just-opened tab is still settling; measure after it has drawn.
    const t = setTimeout(measure, 350);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [current, target, step, width, height]);

  // Android back ends the tour instead of leaving the screen underneath.
  useEffect(() => {
    if (step === null || Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      useTourStore.getState().stop();
      return true;
    });
    return () => sub.remove();
  }, [step]);

  if (step === null || !current) return null;

  const last = step === TOUR_STEPS.length - 1;
  const { go, stop } = useTourStore.getState();
  const next = () => (last ? (stop(), router.navigate('/')) : go(step + 1));

  // The tip sits below the hole when there's room, otherwise above it (the tab bar).
  const below = rect ? rect.y + rect.h < height / 2 : false;
  const tipStyle = rect
    ? below
      ? { top: rect.y + rect.h + TIP_GAP }
      : { bottom: height - rect.y + TIP_GAP }
    : null;

  return (
    <View
      style={StyleSheet.absoluteFill}
      role="dialog"
      aria-label="Feature tour"
      accessibilityViewIsModal
      aria-modal
    >
      {rect ? (
        <>
          <View style={[styles.dim, { left: 0, top: 0, width, height: Math.max(0, rect.y) }]} />
          <View style={[styles.dim, { left: 0, top: rect.y + rect.h, width, bottom: 0 }]} />
          <View
            style={[
              styles.dim,
              { left: 0, top: rect.y, width: Math.max(0, rect.x), height: rect.h },
            ]}
          />
          <View
            style={[styles.dim, { left: rect.x + rect.w, top: rect.y, right: 0, height: rect.h }]}
          />
          {/* Two rings: white shows against the dimmed area, the inner one (the text colour)
              against the screen in the hole, so the target is outlined on light and dark. */}
          <View
            pointerEvents="none"
            style={[styles.ring, { left: rect.x, top: rect.y, width: rect.w, height: rect.h }]}
          >
            <View className="flex-1 rounded-xl border-2 border-foreground" />
          </View>
        </>
      ) : (
        <View style={[styles.dim, StyleSheet.absoluteFill]} />
      )}

      {/* No tip until the step's screen is open and its target measured: a placeholder spot
          made the card jump from the middle to its real place on every step. */}
      {tipStyle ? (
        <View
          className="absolute left-4 right-4 gap-3 rounded-xl border border-border bg-popover p-4 shadow-lg"
          style={tipStyle}
        >
          <Text className="text-xs font-medium text-muted-foreground">
            {step + 1} of {TOUR_STEPS.length}
          </Text>
          <Text role="heading" className="text-lg font-semibold">
            {current.title}
          </Text>
          <Text className="text-sm leading-6 text-muted-foreground">{current.body}</Text>
          <View className="flex-row items-center gap-2 pt-1">
            {last ? null : (
              <Button variant="ghost" onPress={() => (stop(), router.navigate('/'))}>
                <Text>Skip</Text>
              </Button>
            )}
            <View className="flex-1" />
            {step > 0 ? (
              <Button variant="outline" onPress={() => go(step - 1)}>
                <Text>Back</Text>
              </Button>
            ) : null}
            <Button onPress={next}>
              <Text>{last ? 'Done' : 'Next'}</Text>
            </Button>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dim: { position: 'absolute', backgroundColor: DIM },
  ring: {
    position: 'absolute',
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#fff',
  },
});
