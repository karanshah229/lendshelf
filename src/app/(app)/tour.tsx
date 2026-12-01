import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { TOUR_CARDS, tourSeenKey } from '@/features/tour/tour';
import { useAuth } from '@/hooks/use-auth';
import { announce } from '@/lib/a11y';
import { useDismissedStore } from '@/stores/dismissed';

/**
 * Take the tour: one card per feature with Back / Next, and a button that opens the screen the
 * card describes. Opened once after onboarding and from Me; leaving it in any way marks it seen.
 */
export default function TourScreen() {
  const { user } = useAuth();
  const [index, setIndex] = useState(0);
  const card = TOUR_CARDS[index]!;
  const last = index === TOUR_CARDS.length - 1;

  // Seen as soon as it opens: skipping or leaving via a card button must not bring it back.
  useEffect(() => {
    if (user) useDismissedStore.getState().dismiss(tourSeenKey(user.uid));
  }, [user]);

  const close = (to: Href = '/') => router.replace(to);
  const go = (i: number) => {
    setIndex(i);
    announce(`${TOUR_CARDS[i]!.title}, ${i + 1} of ${TOUR_CARDS.length}`);
  };

  return (
    <Screen
      header={
        <ScreenHeader
          title="Tour"
          subtitle={`${index + 1} of ${TOUR_CARDS.length}`}
          back={() => close()}
          right={
            last ? null : (
              <Button variant="ghost" onPress={() => close()}>
                <Text>Skip</Text>
              </Button>
            )
          }
        />
      }
      scroll
      className="flex-grow justify-center gap-8"
    >
      <View
        className="flex-row justify-center gap-2"
        role="progressbar"
        aria-label="Tour progress"
        aria-valuemin={1}
        aria-valuemax={TOUR_CARDS.length}
        aria-valuenow={index + 1}
      >
        {TOUR_CARDS.map((c, i) => (
          <View
            key={c.title}
            className={
              i === index ? 'h-2 w-6 rounded-full bg-primary' : 'size-2 rounded-full bg-muted'
            }
          />
        ))}
      </View>

      <View className="items-center gap-4 px-2">
        <View className="size-24 items-center justify-center rounded-3xl bg-muted">
          <Icon as={card.icon} size={44} className="text-foreground" />
        </View>
        <Text role="heading" className="text-center text-2xl font-bold tracking-tight">
          {card.title}
        </Text>
        <Text className="text-center text-base leading-7 text-muted-foreground">{card.body}</Text>
        {card.show ? (
          <Button variant="outline" onPress={() => close(card.show!.href)}>
            <Text>{card.show.label}</Text>
          </Button>
        ) : null}
      </View>

      <View className="flex-row gap-3">
        <Button
          variant="outline"
          className="flex-1"
          disabled={index === 0}
          onPress={() => go(index - 1)}
        >
          <Text>Back</Text>
        </Button>
        <Button className="flex-1" onPress={() => (last ? close() : go(index + 1))}>
          <Text>{last ? 'Done' : 'Next'}</Text>
        </Button>
      </View>
    </Screen>
  );
}
