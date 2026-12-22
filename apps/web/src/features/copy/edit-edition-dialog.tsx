import {
  FORMAT_OPTIONS,
  LANGUAGE_OPTIONS,
  languageName,
} from '@lendshelf/core/features/copy/edition';
import { updateItemEdition } from '@lendshelf/core/features/shared/mutations';
import type { Item, ItemFormat, WithId } from '@lendshelf/core/types/model';
import { LoaderCircle } from 'lucide-react';
import { useId, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { toast, toastError } from '@/lib/toast';

const NONE = '__none__';

/** The language choices: "Not set", the item's own unlisted language, then the list. */
export function languageChoices(current: string | null): { value: string; label: string }[] {
  const opts = [{ value: NONE, label: 'Not set' }, ...LANGUAGE_OPTIONS];
  if (current && !opts.some((o) => o.value === current)) {
    opts.splice(1, 0, { value: current, label: languageName(current) ?? current });
  }
  return opts;
}

/**
 * Edit a copy's format and language. Form state starts from the item when mounted: give it a
 * `key` that changes per opening so it resets.
 */
export function EditEditionDialog({
  item,
  open,
  onOpenChange,
}: {
  item: WithId<Item>;
  open: boolean;
  onOpenChange(open: boolean): void;
}) {
  const id = useId();
  const [format, setFormat] = useState<ItemFormat | null>(item.format);
  const [language, setLanguage] = useState<string | null>(item.language);
  const [saving, setSaving] = useState(false);
  const options = useMemo(() => languageChoices(item.language), [item.language]);

  const save = async () => {
    setSaving(true);
    try {
      await updateItemEdition(item.id, { format, language });
      toast.success('Edition details saved');
      onOpenChange(false);
    } catch (e) {
      toastError(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edition details</DialogTitle>
          <DialogDescription>Helps borrowers know which edition they’re getting.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label id={`${id}-format`}>Format</Label>
          <ToggleGroup
            type="single"
            value={format ?? ''}
            onValueChange={(v) => setFormat((v as ItemFormat | '') || null)}
            aria-labelledby={`${id}-format`}
            className="w-full"
          >
            {FORMAT_OPTIONS.map((o) => (
              <ToggleGroupItem key={o.value} value={o.value} className="flex-1">
                {o.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-language`}>Language</Label>
          <Select
            value={language ?? NONE}
            onValueChange={(v) => setLanguage(v === NONE ? null : v)}
          >
            <SelectTrigger id={`${id}-language`}>
              <SelectValue placeholder="Choose a language" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {options.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={() => void save()} disabled={saving}>
            {saving ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
