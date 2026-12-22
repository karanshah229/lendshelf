/**
 * The "Your circle" row on the Browse tab (D4, C10): avatars, people found by the latest contacts
 * sync first and marked "New on LendShelf" (E13), then by book count, and a trailing "+ Invite"
 * (E2).
 */
import { router } from 'expo-router';
import { UserPlus } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import type { LinkedOwner } from '@lendshelf/core/hooks/use-links';
import { useContactsStore } from '@lendshelf/core/stores/contacts';

import { newOnLendShelf } from '@lendshelf/core/features/contacts/resync';
import { useInvite } from '@lendshelf/core/features/invite/use-invite';
import { useNow } from '@lendshelf/core/features/loans/use-needs-you';
import { joinNames, shortNames } from '@lendshelf/core/features/shared/people';
import { PersonAvatar, SectionHeader } from '@/features/shared/ui';

export function CircleRow({
  links,
  counts,
}: {
  links: LinkedOwner[];
  counts: Map<string, number>;
}) {
  const invite = useInvite();
  const newOwnerIds = useContactsStore((s) => s.newOwnerIds);
  const lastSyncedAt = useContactsStore((s) => s.lastSyncedAt);
  const now = useNow();
  const fresh = useMemo(
    () => newOnLendShelf({ newOwnerIds, lastSyncedAt, now: now.getTime() }),
    [newOwnerIds, lastSyncedAt, now]
  );
  const people = useMemo(
    () =>
      [...links].sort(
        (a, b) =>
          // New people first, so the chip is next to them.
          Number(fresh.has(b.ownerId)) - Number(fresh.has(a.ownerId)) ||
          (counts.get(b.ownerId) ?? 0) - (counts.get(a.ownerId) ?? 0)
      ),
    [links, counts, fresh]
  );
  const newNames = people.filter((p) => fresh.has(p.ownerId)).map((p) => p.displayName);
  // Kept apart from each other: two friends never share a label (QA Android #4).
  const labels = shortNames(people.map((p) => p.displayName));
  return (
    <View>
      <SectionHeader
        title="Your circle"
        count={links.length || undefined}
        description={`${links.length} ${links.length === 1 ? 'friend' : 'friends'} on LendShelf`}
      />
      {newNames.length ? (
        <View className="flex-row pb-3">
          <Badge variant="secondary">
            <Text>New on LendShelf: {joinNames(shortNames(newNames))}</Text>
          </Badge>
        </View>
      ) : null}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="gap-3 px-1"
        className="-mx-4"
        contentContainerStyle={{ paddingHorizontal: 16 }}
      >
        {people.map((p, i) => {
          const n = counts.get(p.ownerId) ?? 0;
          return (
            <Pressable
              key={p.ownerId}
              onPress={() => router.push({ pathname: '/person/[uid]', params: { uid: p.ownerId } })}
              className="w-[72px] items-center gap-1.5 active:opacity-70"
              accessibilityRole="button"
              accessibilityLabel={`${p.displayName}, ${n} books${fresh.has(p.ownerId) ? ', new on LendShelf' : ''}`}
            >
              <PersonAvatar
                name={p.displayName}
                size="lg"
                className={fresh.has(p.ownerId) ? 'border-2 border-primary' : undefined}
              />
              <Text className="text-center text-xs font-medium" numberOfLines={2}>
                {labels[i] || p.displayName}
              </Text>
              <Text className="-mt-1 text-[10px] text-muted-foreground">
                {n} {n === 1 ? 'book' : 'books'}
              </Text>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => void invite()}
          className="w-[72px] items-center gap-1.5 active:opacity-70"
          accessibilityRole="button"
          accessibilityLabel="Invite friends to LendShelf"
        >
          <View className="size-16 items-center justify-center rounded-full border border-dashed border-border">
            <Icon as={UserPlus} size={22} className="text-muted-foreground" />
          </View>
          <Text className="text-center text-xs font-medium">+ Invite</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}
