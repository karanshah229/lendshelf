/**
 * The setup card: "Get set up · n of 3" with Find your people · Add your books · Set your
 * pickup spot, one filled primary (the first unfinished step), × once two are done. With an
 * empty circle it is Home's empty state, with the copy for the user's case.
 */
import {
  addBooksLabel,
  setupBooksLine,
  syncErrorText,
  type SetupCopy,
} from '@lendshelf/core/features/first-run/first-run';
import type { SetupCardState, SetupStep } from '@lendshelf/core/features/home/home';
import { useInvite } from '@lendshelf/core/features/invite/use-invite';
import { joinNames, shortName } from '@lendshelf/core/features/shared/people';
import { errorCode } from '@lendshelf/core/lib/errors';
import { syncContactsNow } from '@lendshelf/core/lib/sync-contacts';
import { useDismissedStore } from '@lendshelf/core/stores/dismissed';
import { Check, X } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { toast } from '@/lib/toast';
import { EditProfileDialog } from '@/features/me/edit-profile-dialog';

/** Key in the dismissed store (the same as the phone app's). */
export const SETUP_DISMISS_KEY = 'setup';

const STEP_LABEL: Record<SetupStep, string> = {
  people: 'Find your people',
  books: 'Add your books',
  pickup: 'Set your pickup spot',
};

/** The browser has no camera scan: "Add your books" searches instead. */
const CAN_SCAN = false;

export function SetupCard({
  state,
  copy,
  friendNames,
  profileName,
  pickupNote,
}: {
  state: SetupCardState;
  /** Title, body and the people step's action for the user's case. */
  copy: SetupCopy;
  /** Names of the people I saved, for the line under Add your books. */
  friendNames: readonly string[];
  profileName: string;
  pickupNote: string | null;
}) {
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const invite = useInvite();

  const runPeople = async () => {
    switch (copy.peopleAction) {
      case 'invite':
        await invite();
        return;
      case 'openSettings':
      case 'askContacts':
        void navigate('/contacts');
        return;
      case 'retry':
        setRetrying(true);
        try {
          const res = await syncContactsNow();
          if (res.status !== 'synced') void navigate('/contacts');
        } catch (e) {
          toast.error(syncErrorText(errorCode(e)));
        } finally {
          setRetrying(false);
        }
    }
  };
  const run = (step: SetupStep) => {
    if (step === 'people') void runPeople();
    else if (step === 'books') void navigate('/add?mode=search');
    else setEditing(true);
  };
  const primaryLabel =
    state.primary === 'people'
      ? copy.peopleActionLabel
      : state.primary === 'books'
        ? addBooksLabel(CAN_SCAN)
        : STEP_LABEL.pickup;
  const title = copy.title ?? `Get set up · ${state.done} of 3`;
  const booksLine = setupBooksLine(
    joinNames(
      friendNames.map((n) => shortName(n) || n),
      2
    )
  );

  return (
    <Card role="region" className="gap-4" aria-labelledby="setup-card-title">
      <div className="flex items-start gap-2">
        <div className="flex flex-1 flex-col gap-1">
          <h2 id="setup-card-title" className="text-base font-semibold">
            {title}
          </h2>
          {copy.body ? <p className="text-sm text-muted-foreground">{copy.body}</p> : null}
        </div>
        {state.canDismiss ? (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => useDismissedStore.getState().dismiss(SETUP_DISMISS_KEY)}
            aria-label="Dismiss setup"
          >
            <X aria-hidden />
          </Button>
        ) : null}
      </div>

      <ol className="flex flex-col gap-2">
        {state.steps.map(({ step, done }) => (
          <li key={step} className="flex items-center gap-3">
            <span
              aria-hidden
              className={
                done
                  ? 'flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/15'
                  : 'flex size-8 shrink-0 items-center justify-center rounded-full border'
              }
            >
              {done ? <Check className="size-3.5 text-emerald-700 dark:text-emerald-400" /> : null}
            </span>
            <span className="flex flex-1 flex-col">
              <span className={done ? 'text-sm text-muted-foreground' : 'text-sm font-medium'}>
                {STEP_LABEL[step]}
                <span className="sr-only">{done ? ', done' : ', not done yet'}</span>
              </span>
              {step === 'books' && !done && booksLine ? (
                <span className="text-xs text-muted-foreground">{booksLine}</span>
              ) : null}
            </span>
          </li>
        ))}
      </ol>

      <Button className="self-start" disabled={retrying} onClick={() => run(state.primary)}>
        {retrying ? 'Checking…' : primaryLabel}
      </Button>

      <EditProfileDialog
        open={editing}
        onOpenChange={setEditing}
        name={profileName}
        pickupNote={pickupNote}
      />
    </Card>
  );
}
