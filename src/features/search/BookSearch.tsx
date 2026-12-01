/**
 * "Does anyone have…?": search the circle's books by title or author, falling back to the
 * catalogue when nobody has it. Shared by Home (search above the feed) and the Search tab.
 * While the box is empty, `idle` is shown instead of results.
 */
import { Globe, Search, X } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { TextInput, View } from 'react-native';

import { BookRow } from '@/components/book-row';
import { LoadErrorState } from '@/components/empty-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { useUid } from '@/hooks/use-auth';
import { announce } from '@/lib/a11y';
import { searchBooks } from '@/lib/search';

import { rankCircleCopies, summarizeCircleCopies } from '@/features/book/circle-copies';
import { CatalogueResults } from '@/features/discover/CatalogueResults';
import { CATALOGUE_MIN_LENGTH } from '@/features/discover/use-catalogue-search';
import {
  useBorrowedItemIds,
  useCircleItems,
  useNameOf,
  useRequestedItemIds,
} from '@/features/shared/hooks';
import { BookRowSkeletons, SectionHeader } from '@/features/shared/ui';
import { wishlistAvailability } from '@/features/wishlist/availability';
import { AvailabilityLine } from '@/features/wishlist/AvailabilityLine';

export function BookSearch({
  idle,
  focusToken,
  resetToken,
  onSearchingChange,
}: {
  /** Shown while nothing is typed. */
  idle?: ReactNode;
  /** Each new value puts the cursor in the box ("Find a book"). */
  focusToken?: number;
  /** Each new value empties the search (leaving the Browse tab). */
  resetToken?: number;
  onSearchingChange?: (searching: boolean) => void;
}) {
  const uid = useUid();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  useEffect(() => {
    if (focusToken) setTimeout(() => inputRef.current?.focus(), 50);
  }, [focusToken]);
  const [q, setQ] = useState('');
  const [showCatalogue, setShowCatalogue] = useState(false);
  // Reset while rendering (not in an effect) when a new token arrives.
  const [seenReset, setSeenReset] = useState(resetToken);
  if (resetToken !== seenReset) {
    setSeenReset(resetToken);
    setQ('');
    setShowCatalogue(false);
  }
  const { items, loading, error, retry } = useCircleItems();
  const requestedItemIds = useRequestedItemIds();
  const borrowedItemIds = useBorrowedItemIds();
  const nameOf = useNameOf();

  const searching = q.trim().length > 0;
  useEffect(() => onSearchingChange?.(searching), [searching, onSearchingChange]);

  const results = useMemo(() => {
    if (!searching) return [];
    // Copies of one book filed under different catalogue records are one row ("2 editions").
    return searchBooks(items, q).map((g) => {
      const ranked = rankCircleCopies(g.copies, {
        uid,
        requestedItemIds,
        borrowedItemIds,
        nameOf,
      });
      const summary = summarizeCircleCopies(ranked);
      return {
        group: g,
        summary,
        availability: wishlistAvailability(summary, nameOf),
        coverUrl: g.copies.find((c) => c.coverUrl)?.coverUrl ?? null,
      };
    });
  }, [items, q, searching, uid, requestedItemIds, borrowedItemIds, nameOf]);

  // Say how many books matched once typing pauses: the count is only shown visually, and focus
  // stays in the search box (WCAG 4.1.3). Debounced, so it isn't read after every letter.
  const resultCount = results.length;
  useEffect(() => {
    if (!searching || loading) return;
    const t = setTimeout(
      () =>
        announce(
          resultCount
            ? `${resultCount} ${resultCount === 1 ? 'book' : 'books'} in your circle`
            : 'No one in your circle has it'
        ),
      800
    );
    return () => clearTimeout(t);
  }, [q, searching, loading, resultCount]);

  const onChangeQuery = (text: string) => {
    setQ(text);
    if (!text.trim()) setShowCatalogue(false);
  };

  const catalogueVisible =
    searching &&
    q.trim().length >= CATALOGUE_MIN_LENGTH &&
    (showCatalogue || (!loading && results.length === 0));

  return (
    <>
      {/* min-h-12, and no fixed height on the field: the text grows at 200 % font instead of
          clipping (1.4.4), and the clear button's hitSlop (to 48 dp) stays inside this box,
          because touches outside a parent never arrive on Android (F8). */}
      <View className="relative mb-4 min-h-12 justify-center">
        <Icon as={Search} size={18} className="absolute left-3 z-10 text-muted-foreground" />
        <Input
          // The ui Input types its ref as the component, not the instance: hand it over untyped.
          ref={(el: unknown) => {
            inputRef.current = el as ComponentRef<typeof TextInput> | null;
          }}
          value={q}
          onChangeText={onChangeQuery}
          placeholder="Does anyone have…?"
          className="min-h-12 pl-10 pr-10"
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
          accessibilityLabel="Does anyone have…? Search by title or author"
        />
        {searching ? (
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-0 rounded-full"
            onPress={() => onChangeQuery('')}
            accessibilityLabel="Clear search"
          >
            <Icon as={X} size={16} className="text-muted-foreground" />
          </Button>
        ) : null}
      </View>

      {!searching ? (
        idle
      ) : (
        <View className="gap-8">
          {loading ? (
            <BookRowSkeletons count={3} />
          ) : error && !results.length ? (
            <LoadErrorState title="Couldn’t search your circle" onRetry={retry} className="py-6" />
          ) : results.length ? (
            <View>
              <SectionHeader
                title="In your circle"
                description={`${results.length} ${results.length === 1 ? 'book' : 'books'}`}
              />
              <View className="gap-1">
                {results.map(({ group, summary, availability, coverUrl }) => (
                  <BookRow
                    key={group.workId}
                    title={group.title}
                    authors={group.authors}
                    coverUrl={coverUrl}
                    href={{ pathname: '/book/[workId]', params: { workId: group.workId } }}
                    meta={
                      // Only my copies: the "You own it" badge says it; skip the wishlist
                      // wording ("You own a copy now").
                      availability.tone === 'mine' ? undefined : (
                        <AvailabilityLine availability={availability} />
                      )
                    }
                    badge={
                      summary.mineCount || group.workIds.length > 1 ? (
                        <>
                          {summary.mineCount ? (
                            <Badge variant="outline">
                              <Text>You own it</Text>
                            </Badge>
                          ) : null}
                          {group.workIds.length > 1 ? (
                            <Badge variant="secondary">
                              <Text>{group.workIds.length} editions</Text>
                            </Badge>
                          ) : null}
                        </>
                      ) : undefined
                    }
                  />
                ))}
              </View>
            </View>
          ) : (
            <Card className="flex-row items-center gap-3 px-4 py-4">
              <View className="size-10 items-center justify-center rounded-full bg-muted">
                <Icon as={Search} size={18} className="text-muted-foreground" />
              </View>
              <View className="flex-1">
                <Text className="font-semibold">No one in your circle has it</Text>
                <Text className="text-sm text-muted-foreground">
                  {q.trim().length >= CATALOGUE_MIN_LENGTH
                    ? 'Here’s what the catalogue found instead.'
                    : 'Keep typing to search the catalogue.'}
                </Text>
              </View>
            </Card>
          )}

          {catalogueVisible ? (
            <CatalogueResults query={q} />
          ) : !loading && results.length && q.trim().length >= CATALOGUE_MIN_LENGTH ? (
            <Button variant="outline" onPress={() => setShowCatalogue(true)}>
              <Icon as={Globe} size={16} />
              <Text>Search the catalogue for “{q.trim()}”</Text>
            </Button>
          ) : null}
        </View>
      )}
    </>
  );
}
