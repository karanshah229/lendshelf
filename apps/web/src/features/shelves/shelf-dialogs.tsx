import { cleanShelfName, validateShelfName } from '@lendshelf/core/features/shelves/logic';
import { LIMITS, type Shelf, type WithId } from '@lendshelf/core/types/model';
import { LoaderCircle, Lock } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';

import { FieldError } from '@/components/states';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Chip } from '@/features/library/chip';

export interface ShelfFormValue {
  name: string;
  isPublic: boolean;
}

/** Create (name + shared/private) or rename a collection. Mount with a `key` to reset. */
export function ShelfFormDialog({
  open,
  onOpenChange,
  shelves,
  editing,
  onSubmit,
}: {
  open: boolean;
  onOpenChange(open: boolean): void;
  shelves: readonly WithId<Shelf>[];
  /** The collection being renamed; omit to create. */
  editing?: WithId<Shelf> | null;
  /** Resolve to close; throw (after showing the error) to stay open. */
  onSubmit(value: ShelfFormValue): Promise<void>;
}) {
  const id = useId();
  const [name, setName] = useState(editing?.name ?? '');
  const [isPublic, setIsPublic] = useState(editing?.isPublic ?? true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const problem = validateShelfName(name, shelves, editing?.id);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    try {
      await onSubmit({ name: cleanShelfName(name), isPublic });
      onOpenChange(false);
    } catch {
      // The caller already showed the error; keep the dialog open.
    } finally {
      setSaving(false);
    }
  };

  const help = isPublic
    ? 'People who have your number saved can see these books.'
    : 'Private: only you can see these books.';

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4" noValidate>
          <DialogHeader>
            <DialogTitle>{editing ? 'Rename collection' : 'New collection'}</DialogTitle>
            {!editing ? (
              <DialogDescription>
                Group your books, e.g. “Kids’ room” or “Cookbooks”.
              </DialogDescription>
            ) : null}
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-name`}>Name</Label>
            <Input
              id={`${id}-name`}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              placeholder="Collection name"
              maxLength={LIMITS.shelfName + 10}
              autoFocus
              autoComplete="off"
              aria-invalid={!!error}
              aria-describedby={error ? `${id}-error` : undefined}
            />
            <FieldError id={`${id}-error`}>{error}</FieldError>
          </div>
          {!editing ? (
            <div className="flex items-center gap-3 rounded-lg border p-3">
              <div className="flex flex-1 flex-col gap-0.5">
                <Label htmlFor={`${id}-public`}>Share with contacts</Label>
                <p id={`${id}-public-help`} className="text-xs text-muted-foreground">
                  {help}
                </p>
              </div>
              <Switch
                id={`${id}-public`}
                checked={isPublic}
                onCheckedChange={setIsPublic}
                aria-describedby={`${id}-public-help`}
              />
            </div>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
              {editing ? 'Save' : 'Create'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Delete a collection after choosing where its books go. */
export function DeleteShelfDialog({
  open,
  onOpenChange,
  shelf,
  others,
  count,
  initialTargetId,
  onConfirm,
}: {
  open: boolean;
  onOpenChange(open: boolean): void;
  shelf: WithId<Shelf>;
  others: readonly WithId<Shelf>[];
  count: number;
  initialTargetId: string | null;
  /** Resolve to close; throw (after showing the error) to stay open. */
  onConfirm(moveToShelfId: string): Promise<void>;
}) {
  const [targetId, setTargetId] = useState(initialTargetId);
  const [busy, setBusy] = useState(false);
  const target = others.find((s) => s.id === targetId) ?? null;

  const confirm = async () => {
    if (!target) return;
    setBusy(true);
    try {
      await onConfirm(target.id);
      onOpenChange(false);
    } catch {
      // The caller already showed the error; keep the dialog open.
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete “{shelf.name}”?</DialogTitle>
          <DialogDescription>
            {count
              ? `Its ${count === 1 ? 'book moves' : `${count} books move`} to the collection you pick. No books are deleted.`
              : 'This collection is empty.'}
          </DialogDescription>
        </DialogHeader>
        {count ? (
          <div className="flex flex-col gap-2">
            <p id="move-books-to" className="text-sm font-medium">
              Move books to
            </p>
            <div role="group" aria-labelledby="move-books-to" className="flex flex-wrap gap-2">
              {others.map((s) => (
                <Chip
                  key={s.id}
                  label={s.name}
                  icon={s.isPublic ? undefined : Lock}
                  selected={s.id === targetId}
                  onClick={() => setTargetId(s.id)}
                />
              ))}
            </div>
            {target && shelf.isPublic !== target.isPublic ? (
              <p className="text-xs text-muted-foreground">
                {target.isPublic
                  ? `${target.name} is shared, so contacts will be able to see these books.`
                  : `${target.name} is private, so contacts won’t see these books any more.`}
              </p>
            ) : null}
          </div>
        ) : null}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={() => void confirm()} disabled={busy || !target}>
            {busy ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
            Delete collection
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
