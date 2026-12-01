import { router, useLocalSearchParams } from 'expo-router';
import {
  Barcode,
  BookCopy,
  BookOpen,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Languages,
  PenLine,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { BookCover } from '@/components/book-cover';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';
import { useUid } from '@/hooks/use-auth';
import { useItem } from '@/hooks/use-items';
import { useLinkMap } from '@/hooks/use-links';
import { useMyLoans } from '@/hooks/use-loans';
import { useVisibleReviews } from '@/hooks/use-reviews';
import { useWatches } from '@/hooks/use-watches';
import type { Item, WithId } from '@/types/model';

import { deriveCopyState, openBorrowLoanFor } from '@/features/copy/copy-actions';
import { editionRows, type EditionRow } from '@/features/copy/edition';
import { EditEditionDialog } from '@/features/copy/EditEditionDialog';
import { DeleteCopySection, OwnerPanel } from '@/features/copy/OwnerPanel';
import { BorrowedLoanFallback, ViewerPanel } from '@/features/copy/ViewerPanel';
import { ReviewList, useRefreshReviewsOnFocus } from '@/features/reviews/ReviewList';
import { Stars } from '@/features/reviews/Stars';
import { useNameOf } from '@/features/shared/hooks';
import { BookHeaderSkeleton, DetailRow, SectionHeader } from '@/features/shared/ui';

const EDITION_ICONS = { format: BookOpen, language: Languages, isbn: Barcode } as const;

function EditionRows({ rows }: { rows: EditionRow[] }) {
  return (
    <>
      {rows.map((row, i) => (
        <View key={row.key}>
          {i > 0 ? <Separator /> : null}
          <DetailRow icon={EDITION_ICONS[row.key]} label={row.label} value={row.value} />
        </View>
      ))}
    </>
  );
}

/** Owner: format, language and ISBN, with Edit (UX-FLOWS D4 Copy page, owner). */
function EditionCard({ item }: { item: WithId<Item> }) {
  const [editing, setEditing] = useState(false);
  return (
    <View>
      <SectionHeader
        title="Edition"
        action={
          <Button variant="ghost" size="sm" onPress={() => setEditing(true)}>
            <Icon as={PenLine} size={14} />
            <Text>Edit</Text>
          </Button>
        }
      />
      <Card className="gap-0 px-4 py-1">
        <EditionRows rows={editionRows(item, 'owner')} />
      </Card>
      <EditEditionDialog
        key={editing ? 'open' : 'closed'}
        item={item}
        open={editing}
        onOpenChange={setEditing}
      />
    </View>
  );
}

/**
 * Viewer: the Edition section starts collapsed and holds format and language only, no ISBN
 * (UX-FLOWS D4 Copy page, viewer; G15).
 */
function ViewerEditionCard({ item }: { item: WithId<Item> }) {
  const [open, setOpen] = useState(false);
  return (
    <View>
      {/* 48 dp touch target (F8); styled like the page's other section headers. */}
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        // react-native-web 0.21 ignores accessibilityState; this gives the web aria-expanded.
        aria-expanded={open}
        accessibilityLabel="Edition"
        accessibilityHint={open ? 'Hides format and language' : 'Shows format and language'}
        className="min-h-12 flex-row items-center justify-between gap-3 rounded-lg px-1 active:bg-accent"
      >
        <Text className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Edition
        </Text>
        <Icon as={open ? ChevronUp : ChevronDown} size={16} className="text-muted-foreground" />
      </Pressable>
      {open ? (
        <Card className="gap-0 px-4 py-1">
          <EditionRows rows={editionRows(item, 'viewer')} />
        </Card>
      ) : null}
    </View>
  );
}

/** Copy page (SPEC §6): one person's physical copy of a Book. */
export default function CopyScreen() {
  const { itemId } = useLocalSearchParams<{ itemId: string }>();
  const uid = useUid();
  const { item, loading: itemLoading } = useItem(itemId);
  const { asBorrower, loading: loansLoading } = useMyLoans();
  // Not readable or gone, but I have it: show it from the loan (DECISIONS #30).
  const fallbackLoan = useMemo(
    () => (item ? null : openBorrowLoanFor(itemId, asBorrower)),
    [item, itemId, asBorrower]
  );
  const loading = itemLoading || (!item && loansLoading);
  // Remember the book while the copy is readable, for the "isn't shared any more" fallback.
  const [seenWorkId, setSeenWorkId] = useState<string | null>(null);
  if (item && item.workId !== seenWorkId) setSeenWorkId(item.workId);
  const { isWatchingBack } = useWatches();
  const linkMap = useLinkMap();
  const nameOf = useNameOf();
  const reviews = useVisibleReviews(item?.workId);
  useRefreshReviewsOnFocus(reviews);

  const ownerPhone = item ? (linkMap.get(item.ownerId)?.ownerPhone ?? null) : null;
  const state = useMemo(
    () =>
      item
        ? deriveCopyState({
            item,
            uid,
            myBorrowerLoans: asBorrower,
            watchingBack: isWatchingBack(item.id),
            hasOwnerPhone: !!ownerPhone,
          })
        : null,
    [item, uid, asBorrower, isWatchingBack, ownerPhone]
  );
  const isMine = state?.role === 'owner';
  const ownerName = item
    ? isMine
      ? 'You'
      : nameOf(item.ownerId)
    : fallbackLoan
      ? (linkMap.get(fallbackLoan.ownerId)?.displayName ?? fallbackLoan.ownerName)
      : '';

  return (
    <Screen
      header={
        <ScreenHeader title={isMine ? 'Your copy' : ownerName ? `${ownerName}’s copy` : 'Copy'} />
      }
    >
      {loading ? (
        <BookHeaderSkeleton />
      ) : !item && fallbackLoan ? (
        <BorrowedLoanFallback
          loan={fallbackLoan}
          ownerName={ownerName}
          ownerPhone={
            linkMap.get(fallbackLoan.ownerId)?.ownerPhone ?? (fallbackLoan.ownerPhone || null)
          }
        />
      ) : !item || !state ? (
        // E3: the owner hid or removed the copy (often while I'm on it). Send me to the Book
        // page for other copies when I know which book it was (QA-ANDROID bug 7).
        <EmptyState
          icon={BookCopy}
          title="This copy isn’t shared any more"
          description="The owner may have hidden or removed it."
        >
          {seenWorkId ? (
            <Button
              onPress={() =>
                router.replace({ pathname: '/book/[workId]', params: { workId: seenWorkId } })
              }
            >
              <Text>See other copies of this book</Text>
            </Button>
          ) : (
            <Button variant="outline" onPress={() => router.back()}>
              <Text>Go back</Text>
            </Button>
          )}
        </EmptyState>
      ) : (
        <View className="w-full max-w-2xl gap-6 self-center">
          <Pressable
            onPress={() =>
              router.push({ pathname: '/book/[workId]', params: { workId: item.workId } })
            }
            className="flex-row gap-4 rounded-xl active:opacity-80"
            accessibilityRole="button"
            accessibilityHint="Opens the book page"
          >
            <BookCover uri={item.coverUrl} title={item.title} size="md" />
            <View className="flex-1 justify-center gap-1.5">
              <Text className="text-xl font-bold leading-6 tracking-tight" numberOfLines={3}>
                {item.title}
              </Text>
              {item.authors.length ? (
                <Text className="text-sm text-muted-foreground" numberOfLines={2}>
                  {item.authors.join(', ')}
                </Text>
              ) : null}
              {reviews.average !== null ? (
                <View className="flex-row items-center gap-1.5">
                  <Stars value={reviews.average} size={12} />
                  <Text className="text-xs text-muted-foreground">
                    {reviews.average.toFixed(1)} · {reviews.count}
                  </Text>
                </View>
              ) : null}
              <View className="flex-row flex-wrap items-center gap-2 pt-1">
                <StatusBadge status={state.status} owner={state.role === 'owner'} />
                <View className="flex-row items-center">
                  <Text className="text-xs font-medium text-muted-foreground">Book page</Text>
                  <Icon as={ChevronRight} size={14} className="text-muted-foreground" />
                </View>
              </View>
            </View>
          </Pressable>

          {state.role === 'owner' ? (
            <OwnerPanel item={item} state={state} />
          ) : (
            <ViewerPanel
              item={item}
              state={state}
              uid={uid}
              ownerName={ownerName}
              ownerPhone={ownerPhone}
            />
          )}

          {isMine ? <EditionCard item={item} /> : null}

          <ReviewList workId={item.workId} reviews={reviews} />

          {isMine ? null : <ViewerEditionCard item={item} />}

          {state.role === 'owner' ? <DeleteCopySection item={item} state={state} /> : null}
        </View>
      )}
    </Screen>
  );
}
