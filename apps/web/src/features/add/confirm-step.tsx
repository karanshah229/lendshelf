import { formatIsbn } from '@lendshelf/core/features/add/isbn';
import {
  LANGUAGES,
  languageName,
  normaliseLanguageInput,
} from '@lendshelf/core/features/add/languages';
import { addCopies, type CopySettings } from '@lendshelf/core/features/add/save';
import type { AddCandidate } from '@lendshelf/core/features/add/types';
import { VISIBILITY_COPY } from '@lendshelf/core/features/copy/visibility-copy';
import { createShelf } from '@lendshelf/core/features/shelves/actions';
import { nextSortOrder } from '@lendshelf/core/features/shelves/logic';
import { useUid } from '@lendshelf/core/hooks/use-auth';
import { useMyShelves } from '@lendshelf/core/hooks/use-shelves';
import { cn } from '@lendshelf/core/lib/utils';
import { defaultShelfId, type ItemFormat, type Visibility } from '@lendshelf/core/types/model';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  HandHeart,
  LoaderCircle,
  Lock,
  Plus,
  TriangleAlert,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useId, useMemo, useState, type ReactNode } from 'react';

import { BookCover } from '@/components/book-cover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/misc';
import { Chip } from '@/features/library/chip';
import { toast, toastError } from '@/lib/toast';
import { ShelfFormDialog } from '@/features/shelves/shelf-dialogs';

/**
 * Collection and visibility are remembered for the next add in this session. Format and
 * language start unset for every book (language: as detected by the catalogue, if it was).
 */
let remembered: Pick<CopySettings, 'shelfId' | 'visibility'> | null = null;

export interface SavedResult {
  count: number;
  shelfName: string;
  titles: string[];
  isbns: string[];
  /** Books that already existed (catalogue or my own), for the wishlist prompt (E11). */
  workIds: string[];
}

export interface ConfirmStepProps {
  candidates: AddCandidate[];
  /** workIds I already own a copy of (duplicate warning, not blocking). */
  ownedWorkIds: ReadonlySet<string>;
  /** Preferred collection (e.g. the one open in My books). */
  preferredShelfId?: string | null;
  onRemove?(key: string): void;
  /** Back to the previous step (the queue, search or typed book), when there is one. */
  onBack?(): void;
  onSaved(result: SavedResult): void;
}

const VISIBILITY: { value: Visibility; title: string; body: string; icon: LucideIcon }[] = (
  [
    ['lendable', HandHeart],
    ['visible', Eye],
    ['hidden', EyeOff],
  ] as const
).map(([value, icon]) => ({
  value,
  title: VISIBILITY_COPY[value].label,
  body: VISIBILITY_COPY[value].help,
  icon,
}));

const FORMATS: { value: ItemFormat; label: string }[] = [
  { value: 'paperback', label: 'Paperback' },
  { value: 'hardcover', label: 'Hardcover' },
  { value: 'other', label: 'Other' },
];

/** Collection, visibility, format and language for one or many new copies, then save. */
export function ConfirmStep({
  candidates,
  ownedWorkIds,
  preferredShelfId,
  onRemove,
  onBack,
  onSaved,
}: ConfirmStepProps) {
  const id = useId();
  const uid = useUid();
  const { shelves, loading: shelvesLoading } = useMyShelves();
  const batch = candidates.length > 1;
  const single = candidates.length === 1 ? candidates[0] : undefined;

  const [shelfChoice, setShelfChoice] = useState<string | null>(null);
  const [creatingShelf, setCreatingShelf] = useState(0);
  const [visibility, setVisibility] = useState<Visibility>(remembered?.visibility ?? 'lendable');
  const [format, setFormat] = useState<ItemFormat | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [language, setLanguage] = useState<string | 'auto' | null>(
    batch ? 'auto' : (single?.language ?? null)
  );
  const [otherLanguage, setOtherLanguage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const shelf = useMemo(() => {
    const ids = [shelfChoice, preferredShelfId, remembered?.shelfId, defaultShelfId(uid)];
    for (const sid of ids) {
      const s = sid ? shelves.find((x) => x.id === sid) : undefined;
      if (s) return s;
    }
    return shelves[0] ?? null;
  }, [shelfChoice, preferredShelfId, shelves, uid]);

  const duplicates = candidates.filter((c) => c.workId && ownedWorkIds.has(c.workId));

  const save = async () => {
    if (!shelf || !candidates.length) return;
    const settings: CopySettings = { shelfId: shelf.id, visibility, format, language };
    setSaving(true);
    try {
      await addCopies({ uid, shelf, candidates, settings });
      remembered = { shelfId: shelf.id, visibility };
      onSaved({
        count: candidates.length,
        shelfName: shelf.name,
        titles: candidates.map((c) => c.title),
        isbns: candidates.map((c) => c.isbn).filter((x): x is string => !!x),
        workIds: candidates.map((c) => c.workId).filter((x): x is string => !!x),
      });
    } catch (e) {
      toastError(e, 'Couldn’t add the book. Please try again.');
      setSaving(false);
    }
  };

  // Language chips: the current value first if it isn't a listed one.
  const languageChips = useMemo(() => {
    const listed = LANGUAGES.map((l) => ({ code: l.code, name: l.name }));
    const detected = single?.language;
    if (detected && !listed.some((l) => l.code === detected)) {
      listed.unshift({ code: detected, name: languageName(detected) ?? detected });
    }
    if (
      typeof language === 'string' &&
      language !== 'auto' &&
      !listed.some((l) => l.code === language)
    ) {
      listed.unshift({ code: language, name: languageName(language) ?? language });
    }
    return listed;
  }, [single?.language, language]);

  let saveLabel = `Add to ${shelf?.name ?? '…'}`;
  if (saving) saveLabel = 'Adding…';
  else if (batch) saveLabel = `Add ${candidates.length} books to ${shelf?.name ?? '…'}`;

  return (
    <div className="flex flex-col gap-6">
      {single ? (
        <div className="flex gap-4">
          <BookCover uri={single.coverUrl} title={single.title} size="md" />
          <div className="flex min-w-0 flex-1 flex-col justify-center gap-1">
            <h2 className="line-clamp-3 text-xl font-bold leading-6 tracking-tight">
              {single.title}
            </h2>
            {single.authors.length ? (
              <p className="line-clamp-2 text-sm text-muted-foreground">
                {single.authors.join(', ')}
              </p>
            ) : null}
            {single.isbn ? (
              <p className="text-xs text-muted-foreground">ISBN {formatIsbn(single.isbn)}</p>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">{candidates.length} books</h2>
          <ul className="divide-y overflow-hidden rounded-xl border bg-card">
            {candidates.map((c) => (
              <li key={c.key} className="flex items-center gap-3 p-2">
                <BookCover uri={c.coverUrl} title={c.title} size="xs" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-semibold">{c.title}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {c.authors.join(', ')}
                  </span>
                  {c.workId && ownedWorkIds.has(c.workId) ? (
                    <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                      You already have a copy
                    </span>
                  ) : null}
                </div>
                {onRemove ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-9 rounded-full"
                    onClick={() => onRemove(c.key)}
                    disabled={saving}
                    aria-label={`Don’t add ${c.title}`}
                  >
                    <X aria-hidden />
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      )}

      {single && duplicates.length ? (
        <p className="flex gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm leading-5 text-amber-800 dark:text-amber-200">
          <TriangleAlert
            aria-hidden
            className="size-[18px] shrink-0 text-amber-600 dark:text-amber-400"
          />
          You already have a copy of this book. Adding it again creates a second copy.
        </p>
      ) : null}

      {/* E8: the collection is only asked when there's more than one. */}
      {shelvesLoading || shelves.length > 1 ? (
        <Group title="Collection" id={`${id}-collection`}>
          {shelvesLoading ? (
            <Spinner />
          ) : (
            <div role="group" aria-labelledby={`${id}-collection`} className="flex flex-wrap gap-2">
              {shelves.map((s) => (
                <Chip
                  key={s.id}
                  label={s.name}
                  icon={s.isPublic ? undefined : Lock}
                  selected={shelf?.id === s.id}
                  onClick={() => setShelfChoice(s.id)}
                />
              ))}
              <Chip
                label="New"
                icon={Plus}
                className="border-dashed"
                onClick={() => setCreatingShelf((k) => k + 1)}
                aria-label="Create a collection"
              />
            </div>
          )}
          {shelf && !shelf.isPublic ? (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <Lock aria-hidden className="size-3 shrink-0" />
              {shelf.name} is private, so only you will see {batch ? 'these books' : 'this book'}.
            </p>
          ) : null}
        </Group>
      ) : null}

      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-2.5 text-sm font-semibold">Who can see it</legend>
        <div className="flex flex-col gap-2">
          {VISIBILITY.map((v) => {
            const selected = visibility === v.value;
            return (
              <label
                key={v.value}
                className={cn(
                  'flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
                  selected ? 'border-primary bg-accent/60' : 'hover:bg-accent'
                )}
              >
                <v.icon
                  aria-hidden
                  className={cn(
                    'size-[18px]',
                    selected ? 'text-foreground' : 'text-muted-foreground'
                  )}
                />
                <span className="flex flex-1 flex-col">
                  <span className="text-sm font-semibold">{v.title}</span>
                  <span className="text-xs text-muted-foreground">
                    {/* A private collection hides it whatever is picked here. */}
                    {shelf && !shelf.isPublic && v.value !== 'hidden'
                      ? 'Applies if you move it to a shared collection.'
                      : v.body}
                  </span>
                </span>
                <input
                  type="radio"
                  name={`${id}-visibility`}
                  value={v.value}
                  checked={selected}
                  onChange={() => setVisibility(v.value)}
                  className="size-4 accent-primary"
                />
              </label>
            );
          })}
        </div>
      </fieldset>

      <button
        type="button"
        onClick={() => setShowDetails((v) => !v)}
        aria-expanded={showDetails}
        aria-controls={`${id}-details`}
        className="flex min-h-10 items-center gap-2 self-start rounded-sm text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {showDetails ? (
          <ChevronUp aria-hidden className="size-4" />
        ) : (
          <ChevronDown aria-hidden className="size-4" />
        )}
        {showDetails ? 'Fewer details' : 'Format and language (optional)'}
      </button>
      {showDetails ? (
        <div id={`${id}-details`} className="flex flex-col gap-6">
          <Group title="Format" hint="Optional" id={`${id}-format`}>
            <div role="group" aria-labelledby={`${id}-format`} className="flex flex-wrap gap-2">
              {FORMATS.map((f) => (
                <Chip
                  key={f.value}
                  label={f.label}
                  selected={format === f.value}
                  onClick={() => setFormat(format === f.value ? null : f.value)}
                />
              ))}
            </div>
          </Group>

          <Group title="Language" hint="Optional" id={`${id}-language`}>
            <div role="group" aria-labelledby={`${id}-language`} className="flex flex-wrap gap-2">
              {batch ? (
                <Chip
                  label="As detected"
                  selected={language === 'auto'}
                  onClick={() => {
                    setLanguage('auto');
                    setOtherLanguage(null);
                  }}
                />
              ) : null}
              {languageChips.map((l) => (
                <Chip
                  key={l.code}
                  label={l.name}
                  selected={language === l.code && otherLanguage === null}
                  onClick={() => {
                    setOtherLanguage(null);
                    setLanguage(language === l.code ? (batch ? 'auto' : null) : l.code);
                  }}
                />
              ))}
              <Chip
                label="Other…"
                selected={otherLanguage !== null}
                onClick={() => setOtherLanguage(otherLanguage === null ? '' : null)}
              />
            </div>
            {otherLanguage !== null ? (
              <Input
                value={otherLanguage}
                onChange={(e) => {
                  setOtherLanguage(e.target.value);
                  setLanguage(normaliseLanguageInput(e.target.value) ?? (batch ? 'auto' : null));
                }}
                placeholder="e.g. Konkani"
                aria-label="Other language"
                maxLength={20}
                autoFocus
                autoCapitalize="words"
                className="max-w-xs"
              />
            ) : null}
          </Group>
        </div>
      ) : null}

      <div className="sticky bottom-20 z-10 flex flex-col-reverse gap-2 border-t bg-background/95 pt-3 backdrop-blur sm:flex-row sm:justify-end md:bottom-0 md:pb-4">
        {onBack ? (
          <Button variant="ghost" size="lg" onClick={onBack} disabled={saving}>
            Back
          </Button>
        ) : null}
        <Button
          size="lg"
          disabled={!shelf || saving || !candidates.length}
          onClick={() => void save()}
          className="sm:min-w-60"
        >
          {saving ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
          {saveLabel}
        </Button>
      </div>

      {creatingShelf ? (
        <ShelfFormDialog
          key={creatingShelf}
          open
          onOpenChange={(o) => !o && setCreatingShelf(0)}
          shelves={shelves}
          onSubmit={async (v) => {
            try {
              const newId = await createShelf({
                uid,
                name: v.name,
                isPublic: v.isPublic,
                sortOrder: nextSortOrder(shelves),
              });
              setShelfChoice(newId);
              toast.success(`Created ${v.name}`);
            } catch (e) {
              toastError(e);
              throw e;
            }
          }}
        />
      ) : null}
    </div>
  );
}

function Group({
  title,
  hint,
  id,
  children,
}: {
  title: string;
  hint?: string;
  id: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2.5">
      <h3 className="flex items-baseline gap-2 text-sm font-semibold">
        <span id={id}>{title}</span>
        {hint ? <span className="text-xs font-normal text-muted-foreground">{hint}</span> : null}
      </h3>
      {children}
    </div>
  );
}
