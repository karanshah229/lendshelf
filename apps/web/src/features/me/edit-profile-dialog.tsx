import { api } from '@lendshelf/core/lib/api';
import { LIMITS } from '@lendshelf/core/types/model';
import { useState } from 'react';
import { toast } from 'sonner';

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
import { Spinner } from '@/components/ui/misc';
import { Textarea } from '@/components/ui/textarea';

import { toastError } from '@/lib/toast';

export interface EditProfileDialogProps {
  open: boolean;
  onOpenChange(open: boolean): void;
  name: string;
  pickupNote: string | null;
}

/** Edit name and pickup note (`completeProfile`). */
export function EditProfileDialog(props: EditProfileDialogProps) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      {props.open ? <EditProfileBody {...props} /> : null}
    </Dialog>
  );
}

/** The name's error, or null when it can be saved. */
export function profileNameError(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length === 0) return 'Enter your name.';
  if (trimmed.length > LIMITS.profileName) return `Keep it under ${LIMITS.profileName} characters.`;
  return null;
}

function EditProfileBody({ onOpenChange, name: initialName, pickupNote }: EditProfileDialogProps) {
  const [name, setName] = useState(initialName);
  const [note, setNote] = useState(pickupNote ?? '');
  const [saving, setSaving] = useState(false);
  const trimmed = name.trim();
  const nameError = profileNameError(name);
  const showNameError = name.length > 0 && !!nameError;
  const noteTooLong = note.trim().length > LIMITS.pickupNote;
  const noteError = noteTooLong ? `Keep it under ${LIMITS.pickupNote} characters.` : null;
  const unchanged = trimmed === initialName && note.trim() === (pickupNote ?? '');

  const save = async () => {
    if (saving || nameError || noteTooLong || unchanged) return;
    setSaving(true);
    try {
      await api.completeProfile({ name: trimmed, pickupNote: note.trim() || null });
      toast.success('Profile updated');
      onOpenChange(false);
    } catch (e) {
      toastError(e, 'Couldn’t save your profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DialogContent className="gap-5">
      <form
        className="flex flex-col gap-5"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <DialogHeader>
          <DialogTitle>Edit profile</DialogTitle>
          <DialogDescription>
            People who have your number see this name when they don’t have you saved under one.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-2">
          <Label htmlFor="profile-name">Name</Label>
          <Input
            id="profile-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            autoCapitalize="words"
            autoComplete="name"
            maxLength={LIMITS.profileName + 10}
            disabled={saving}
            aria-invalid={showNameError || undefined}
            aria-describedby={showNameError ? 'profile-name-error' : undefined}
          />
          <FieldError id="profile-name-error">{showNameError ? nameError : null}</FieldError>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between">
            <Label htmlFor="pickup-note">Pickup note</Label>
            <span
              className={noteTooLong ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'}
            >
              {note.trim().length}/{LIMITS.pickupNote}
            </span>
          </div>
          <Textarea
            id="pickup-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. My place in Indiranagar, weekends are best"
            rows={3}
            // The limit is enforced while typing, so the note can't silently disable Save.
            maxLength={LIMITS.pickupNote}
            disabled={saving}
            aria-invalid={noteTooLong || undefined}
            aria-describedby={
              noteTooLong ? 'pickup-note-error pickup-note-help' : 'pickup-note-help'
            }
          />
          <FieldError id="pickup-note-error">{noteError}</FieldError>
          <p id="pickup-note-help" className="text-xs text-muted-foreground">
            Shown on your books so borrowers know where and when to pick them up.
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving || !!nameError || noteTooLong || unchanged}>
            {saving ? <Spinner label="Saving" /> : null}
            Save
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
