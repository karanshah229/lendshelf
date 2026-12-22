import {
  fillFromCover,
  listFields,
  photoBase64,
  readableMimeType,
  type CoverReadState,
} from '@lendshelf/core/features/add/cover-read';
import { formatIsbn } from '@lendshelf/core/features/add/isbn';
import {
  findCatalogueMatches,
  type OlSearchResult,
} from '@lendshelf/core/features/add/open-library';
import { coverContentType, UNSUPPORTED_COVER_MESSAGE } from '@lendshelf/core/features/add/save';
import type { AddCandidate } from '@lendshelf/core/features/add/types';
import { api } from '@lendshelf/core/lib/api';
import { cn } from '@lendshelf/core/lib/utils';
import {
  Camera,
  Check,
  ImagePlus,
  LoaderCircle,
  PenLine,
  ScanText,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent } from 'react';

import { BookCover } from '@/components/book-cover';
import { FieldError } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast, toastError } from '@/lib/toast';

import {
  manualCandidate,
  MAX_COVER_BYTES,
  MAX_TITLE,
  readAsDataUrl,
  validateManual,
  type ManualErrors,
  type ManualPhoto,
} from './manual-form';
import { ResultRow } from './search-panel';

/** Don't hold up saving for a slow catalogue. */
const CHECK_TIMEOUT_MS = 6000;

export interface ManualPrefill {
  title?: string;
  isbn?: string;
}

/** Phones and tablets: offer "Take a photo" (the file input's `capture`) as well as choosing one. */
function useTouchDevice(): boolean {
  const [touch] = useState(
    () => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches
  );
  return touch;
}

/**
 * A book typed in by hand: title, authors, optional ISBN and cover photo. A photo of the cover
 * (or of the copyright page) is read by the backend and fills the empty fields. Before
 * continuing, the catalogue is checked for the same title ("Is it one of these?"), because
 * hand-entered books are private to whoever typed them in (E8, C13).
 */
export function ManualPanel({
  prefill,
  autoFocus,
  ownedWorkIds,
  resolvingKey,
  onPickWork,
  onContinue,
  onDraftChange,
}: {
  prefill: ManualPrefill;
  /** Focus the title on mount (only when this tab is the one showing). */
  autoFocus?: boolean;
  ownedWorkIds: ReadonlySet<string>;
  /** Key of the catalogue result being resolved, to show a spinner. */
  resolvingKey: string | null;
  onPickWork(result: OlSearchResult): void;
  onContinue(candidate: AddCandidate): void;
  /** Whether anything has been typed or picked, so leaving can ask first (F2). */
  onDraftChange?(hasDraft: boolean): void;
}) {
  const id = useId();
  const touch = useTouchDevice();
  const [title, setTitle] = useState(prefill.title ?? '');
  const [authors, setAuthors] = useState('');
  const [isbn, setIsbn] = useState(prefill.isbn ? formatIsbn(prefill.isbn) : '');
  const [photo, setPhoto] = useState<ManualPhoto | null>(null);
  const [language, setLanguage] = useState<string | null>(null);
  const [coverRead, setCoverRead] = useState<CoverReadState>({ status: 'idle' });
  const [errors, setErrors] = useState<ManualErrors>({});
  const [checking, setChecking] = useState(false);
  const [review, setReview] = useState<{
    candidate: AddCandidate;
    matches: OlSearchResult[];
  } | null>(null);
  /** Latest photo read; an older one finishing late is ignored. */
  const readSeq = useRef(0);
  const fieldsRef = useRef({ title, authors, isbn });
  const check = useRef<AbortController | null>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const detailsInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fieldsRef.current = { title, authors, isbn };
  }, [title, authors, isbn]);
  const hasDraft = !!(title.trim() || authors.trim() || isbn.trim() || photo);
  useEffect(() => {
    onDraftChange?.(hasDraft);
  }, [hasDraft, onDraftChange]);
  useEffect(() => () => check.current?.abort(), []);

  /** Read the photo and fill whatever the user hasn't typed yet. */
  const readPhoto = async (base64: string, mimeType: string | null) => {
    const type = readableMimeType(mimeType);
    if (!type) return;
    const seq = ++readSeq.current;
    setCoverRead({ status: 'reading' });
    try {
      const res = await api.readCover({ image: base64, mimeType: type });
      if (seq !== readSeq.current) return;
      if (res.status === 'read') {
        const { fields, filled } = fillFromCover(fieldsRef.current, res.book);
        setTitle(fields.title);
        setAuthors(fields.authors);
        setIsbn(fields.isbn);
        if (filled.includes('title')) setErrors((e) => ({ ...e, title: undefined }));
        if (res.book.language) setLanguage((l) => l ?? res.book.language);
        setCoverRead(
          filled.length ? { status: 'filled', fields: filled } : { status: 'nothingNew' }
        );
      } else if (res.status === 'unreadable') {
        setCoverRead({ status: 'unreadable' });
      } else {
        setCoverRead({ status: 'failed', limit: res.reason === 'limit' });
      }
    } catch {
      if (seq === readSeq.current) setCoverRead({ status: 'failed' });
    }
  };

  /**
   * `cover`: the photo becomes the book's cover and is read. `details`: a photo of the
   * copyright page, only read (for the ISBN), never shown.
   */
  const onFile = async (e: ChangeEvent<HTMLInputElement>, purpose: 'cover' | 'details') => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_COVER_BYTES) {
      toast.error('That photo is too large. Pick one under 5 MB.');
      return;
    }
    const mimeType = coverContentType(file.type, file.name);
    if (!mimeType) {
      toast.error(UNSUPPORTED_COVER_MESSAGE);
      return;
    }
    try {
      const uri = await readAsDataUrl(file);
      if (purpose === 'cover') setPhoto({ uri, mimeType });
      const base64 = photoBase64({ uri });
      if (base64) void readPhoto(base64, mimeType);
    } catch (err) {
      toastError(err, 'Couldn’t open that photo.');
    }
  };

  const removePhoto = () => {
    setPhoto(null);
    readSeq.current++;
    setCoverRead({ status: 'idle' });
  };

  const reading = coverRead.status === 'reading';

  const checkCatalogue = async (candidate: AddCandidate) => {
    check.current?.abort();
    const controller = new AbortController();
    check.current = controller;
    const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);
    setChecking(true);
    let matches: OlSearchResult[] = [];
    try {
      matches = await findCatalogueMatches(candidate, { signal: controller.signal });
    } catch {
      // Offline, slow or failed: the check is only a helper, so carry on with what was typed.
    } finally {
      clearTimeout(timer);
    }
    if (check.current !== controller) return;
    check.current = null;
    setChecking(false);
    if (matches.length) setReview({ candidate, matches });
    else onContinue(candidate);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next = validateManual({ title, isbn });
    setErrors(next);
    if (next.title || next.isbn) return;
    void checkCatalogue(manualCandidate({ title, authors, isbn, photo, language }));
  };

  if (review) {
    return (
      <CatalogueMatches
        typedTitle={review.candidate.title}
        matches={review.matches}
        ownedWorkIds={ownedWorkIds}
        resolvingKey={resolvingKey}
        onPick={onPickWork}
        onKeepMine={() => onContinue(review.candidate)}
        onEdit={() => setReview(null)}
      />
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      {/* Hidden file inputs: the buttons below open them. */}
      <input
        ref={coverInput}
        type="file"
        accept="image/*"
        className="hidden"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => void onFile(e, 'cover')}
      />
      <input
        ref={cameraInput}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => void onFile(e, 'cover')}
      />
      <input
        ref={detailsInput}
        type="file"
        accept="image/*"
        {...(touch ? { capture: 'environment' as const } : {})}
        className="hidden"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => void onFile(e, 'details')}
      />

      {!photo && !title.trim() ? (
        <PhotoPrompt
          touch={touch}
          onTake={() => cameraInput.current?.click()}
          onChoose={() => coverInput.current?.click()}
        />
      ) : null}

      <div className="flex gap-4">
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => coverInput.current?.click()}
            aria-label={photo ? 'Change cover photo' : 'Add a cover photo'}
            className="rounded-md outline-none hover:opacity-90 focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {photo ? (
              <BookCover uri={photo.uri} title={title} size="md" />
            ) : (
              <span className="flex aspect-[2/3] w-24 flex-col items-center justify-center gap-1.5 rounded-md border border-dashed bg-muted/50">
                <ImagePlus aria-hidden className="size-5 text-muted-foreground" />
                <span className="text-center text-[11px] font-medium text-muted-foreground">
                  Cover photo
                </span>
              </span>
            )}
          </button>
          <div className="flex gap-1">
            {touch ? (
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-9 rounded-full"
                onClick={() => cameraInput.current?.click()}
                aria-label="Take a cover photo"
              >
                <Camera aria-hidden />
              </Button>
            ) : null}
            {photo ? (
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-9 rounded-full"
                onClick={removePhoto}
                aria-label="Remove cover photo"
              >
                <Trash2 aria-hidden />
              </Button>
            ) : null}
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-1.5">
          <Label htmlFor={`${id}-title`}>Title</Label>
          <Input
            id={`${id}-title`}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (errors.title) setErrors((x) => ({ ...x, title: undefined }));
            }}
            placeholder={reading ? 'Reading the cover…' : 'The book’s title'}
            autoFocus={autoFocus && !prefill.title}
            autoCapitalize="words"
            maxLength={MAX_TITLE}
            aria-invalid={!!errors.title}
            aria-describedby={errors.title ? `${id}-title-error` : `${id}-title-help`}
          />
          {errors.title ? (
            <FieldError id={`${id}-title-error`}>{errors.title}</FieldError>
          ) : (
            <p id={`${id}-title-help`} className="text-xs text-muted-foreground">
              As printed on the cover.
            </p>
          )}
        </div>
      </div>

      <CoverReadLine state={coverRead} />

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-authors`}>Author</Label>
        <Input
          id={`${id}-authors`}
          value={authors}
          onChange={(e) => setAuthors(e.target.value)}
          placeholder={reading ? 'Reading the cover…' : 'e.g. R. K. Narayan'}
          autoCapitalize="words"
          aria-describedby={`${id}-authors-help`}
        />
        <p id={`${id}-authors-help`} className="text-xs text-muted-foreground">
          Separate several authors with commas.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-isbn`}>
          ISBN <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Input
          id={`${id}-isbn`}
          value={isbn}
          onChange={(e) => {
            setIsbn(e.target.value);
            if (errors.isbn) setErrors((x) => ({ ...x, isbn: undefined }));
          }}
          placeholder="10 or 13 digits"
          inputMode="numeric"
          autoComplete="off"
          aria-invalid={!!errors.isbn}
          aria-describedby={errors.isbn ? `${id}-isbn-error` : undefined}
        />
        <FieldError id={`${id}-isbn-error`}>{errors.isbn}</FieldError>
        {!isbn.trim() && !errors.isbn ? (
          <button
            type="button"
            onClick={() => detailsInput.current?.click()}
            disabled={reading}
            title="Reads the ISBN from a photo of the copyright page"
            className="flex items-center gap-1.5 self-start rounded-sm py-1 text-xs font-medium text-primary outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50"
          >
            <ScanText aria-hidden className="size-3.5" />
            Read it from the copyright page
          </button>
        ) : null}
      </div>

      <Button type="submit" size="lg" disabled={checking || reading}>
        {checking ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
        {checking ? 'Checking the catalogue…' : 'Continue'}
      </Button>
    </form>
  );
}

/** "Is it one of these?": catalogue records matching a hand-entered title. */
function CatalogueMatches({
  typedTitle,
  matches,
  ownedWorkIds,
  resolvingKey,
  onPick,
  onKeepMine,
  onEdit,
}: {
  typedTitle: string;
  matches: OlSearchResult[];
  ownedWorkIds: ReadonlySet<string>;
  resolvingKey: string | null;
  onPick(result: OlSearchResult): void;
  onKeepMine(): void;
  onEdit(): void;
}) {
  const busy = resolvingKey !== null;
  return (
    <section aria-labelledby="catalogue-matches" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="catalogue-matches" className="text-lg font-semibold">
          Is it one of these?
        </h2>
        <p className="text-sm leading-5 text-muted-foreground">
          Pick the catalogue’s record so friends can find your copy, with its cover and description.
        </p>
      </div>
      <ul className="-mx-2 flex flex-col gap-0.5">
        {matches.map((r) => (
          <li key={r.workKey}>
            <ResultRow
              result={r}
              owned={ownedWorkIds.has(`ol_${r.workKey}`)}
              resolving={resolvingKey === r.workKey}
              disabled={busy}
              onClick={() => onPick(r)}
            />
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-2">
        <Button
          size="lg"
          variant="outline"
          onClick={onKeepMine}
          disabled={busy}
          className="h-auto min-h-11 whitespace-normal py-2"
        >
          <PenLine aria-hidden />
          No, add “{typedTitle}” as I typed it
        </Button>
        <Button variant="ghost" onClick={onEdit} disabled={busy}>
          Back to edit
        </Button>
      </div>
    </section>
  );
}

/** The first thing on an empty form: a photo fills it in, typing is the fallback. */
function PhotoPrompt({
  touch,
  onTake,
  onChoose,
}: {
  touch: boolean;
  onTake(): void;
  onChoose(): void;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-card p-3">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted">
          <ScanText aria-hidden className="size-[18px]" />
        </span>
        <div className="flex flex-1 flex-col gap-0.5">
          <p className="text-sm font-semibold">Snap the cover instead of typing</p>
          <p className="text-xs leading-4 text-muted-foreground">
            We’ll read the title and author from it, in any language, and use it as the cover.
          </p>
        </div>
      </div>
      <div className="flex gap-2">
        {touch ? (
          <Button type="button" size="sm" onClick={onTake} className="flex-1">
            <Camera aria-hidden />
            Take a photo
          </Button>
        ) : null}
        <Button
          type="button"
          size="sm"
          variant={touch ? 'outline' : 'default'}
          onClick={onChoose}
          className="flex-1"
        >
          <ImagePlus aria-hidden />
          {touch ? 'From gallery' : 'Choose a photo'}
        </Button>
      </div>
    </div>
  );
}

/** What reading the photo did, under the photo and title. */
function CoverReadLine({ state }: { state: CoverReadState }) {
  if (state.status === 'idle') return null;
  if (state.status === 'reading') {
    return (
      <p aria-live="polite" className="-mt-2 flex items-center gap-2 text-xs text-muted-foreground">
        <LoaderCircle aria-hidden className="size-3.5 animate-spin" />
        Reading the photo… about 2 seconds.
      </p>
    );
  }
  const ok = state.status === 'filled' || state.status === 'nothingNew';
  let message: string;
  if (state.status === 'filled') {
    message = `Filled in the ${listFields(state.fields)} from your photo. Check ${state.fields.length > 1 ? 'them' : 'it'} before you continue.`;
  } else if (state.status === 'nothingNew') {
    message = 'Read the photo; your typed details are unchanged.';
  } else if (state.status === 'unreadable') {
    message =
      'Couldn’t read a title on that photo. Type it in, or try a sharper, straight-on photo.';
  } else if (state.limit) {
    message = 'You’ve read a lot of photos today. Type the details in for now.';
  } else {
    message = 'Couldn’t read the photo just now. Type the details in instead.';
  }
  return (
    <p
      aria-live="polite"
      className="-mt-2 flex items-start gap-2 text-xs leading-4 text-muted-foreground"
    >
      {ok ? (
        <Check aria-hidden className={cn('mt-0.5 size-3.5 shrink-0 text-primary')} />
      ) : (
        <TriangleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
      )}
      {message}
    </p>
  );
}
