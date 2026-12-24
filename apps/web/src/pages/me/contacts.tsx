import {
  CONTACTS_OFF_COPY,
  type ContactsAction,
  type ContactsResultCopy,
} from '@lendshelf/core/features/first-run/first-run';
import { useInvite } from '@lendshelf/core/features/invite/use-invite';
import { useLinks } from '@lendshelf/core/hooks/use-links';
import { timeAgo } from '@lendshelf/core/lib/dates';
import { formatPhone } from '@lendshelf/core/lib/phone';
import { isOnboarded, useContactsStore } from '@lendshelf/core/stores/contacts';
import { useSessionStore } from '@lendshelf/core/stores/session';
import {
  Check,
  CircleAlert,
  EyeOff,
  Lock,
  MessageCircle,
  RefreshCw,
  RotateCw,
  Sparkles,
  UserPlus,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';

import { AuthShell } from '@/components/auth-shell';
import { ListRow } from '@/components/list-row';
import { PersonAvatar } from '@/components/person-avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { OfflineHint, offlineDescription } from '@/components/offline';
import { Spinner } from '@/components/ui/misc';
import { ManualContacts } from '@/features/contacts/manual-contacts';
import { useContactsCheck } from '@/features/contacts/use-contacts-check';
import { peopleOnLendShelf } from '@/features/contacts/use-manual-sync';
import { useOnline } from '@/lib/use-online';
import { finishContactsStep } from '@/features/first-run/finish-contacts-step';

const AVATARS_SHOWN = 5;
const INTRO =
  'LendShelf shows you books shared by people whose numbers you have saved. It checks which of your contacts use the app.';

/**
 * Find your people (sign-in step 5 of 5) and, later, Me › Your contacts. The web can't read an
 * address book: the people you know are added by hand or, on Android, chosen with the system
 * contact picker, then their numbers are checked. The result is shown on this page, never only
 * as a toast: who was found, or the invite block.
 */
export default function ContactsPage() {
  const uid = useSessionStore((s) => s.user?.uid) ?? '';
  const onboarding = useContactsStore((s) => !isOnboarded(s.onboarded, uid));
  const syncing = useContactsStore((s) => s.syncing);
  const { run, synced, foundNames, result, error, newLine, status, syncAnywayDialog } =
    useContactsCheck();
  const invite = useInvite();
  const navigate = useNavigate();

  const finish = () => finishContactsStep(uid, navigate);
  const runSync = () => void run();
  const act = (action: ContactsAction) => (action === 'invite' ? void invite() : finish());

  const showResult = onboarding && !!result;

  const stepTitle = onboarding ? 'Find your people' : 'Contacts';
  const title = showResult ? result.title : stepTitle;
  const description = showResult ? result.body : INTRO;

  const goBack = () => {
    if (window.history.state?.idx > 0) void navigate(-1);
    else void navigate('/me', { replace: true });
  };

  return (
    <AuthShell
      icon={Users}
      title={title}
      description={description}
      step={onboarding ? { current: 5, total: 5 } : undefined}
      onBack={onboarding ? undefined : goBack}
      footer={
        <>
          {showResult ? (
            <ResultActions result={result} onAction={act} />
          ) : (
            <SyncActions
              onboarding={onboarding}
              syncing={syncing}
              failed={!!error}
              onSync={runSync}
              onSkip={finish}
              onInvite={() => void invite()}
            />
          )}
          {syncAnywayDialog}
        </>
      }
    >
      <p role="status" className="sr-only">
        {showResult ? [result.title, result.names].filter(Boolean).join('. ') : status}
      </p>

      {showResult ? <FoundPeople names={foundNames} line={result.names} /> : <PrivacyPoints />}

      {error ? <SyncError message={error} syncing={syncing} onRetry={runSync} /> : null}

      {onboarding ? null : <CircleSummary newLine={synced ? newLine : null} />}

      {showResult ? null : <ManualContacts />}
    </AuthShell>
  );
}

/** After a sync during sign-in: the result's one primary action and its secondary. */
function ResultActions({
  result,
  onAction,
}: {
  result: ContactsResultCopy;
  onAction(action: ContactsAction): void;
}) {
  const { primary, secondary } = result;
  return (
    <>
      <Button size="lg" onClick={() => onAction(primary.action)}>
        {primary.action === 'invite' ? <MessageCircle aria-hidden /> : null}
        {primary.label}
      </Button>
      {secondary ? (
        <Button
          variant="ghost"
          className="text-muted-foreground"
          onClick={() => onAction(secondary.action)}
        >
          {secondary.label}
        </Button>
      ) : null}
    </>
  );
}

/** Before a result: check the contacts, then skip (sign-in) or invite (from Me). */
function SyncActions({
  onboarding,
  syncing,
  failed,
  onSync,
  onSkip,
  onInvite,
}: {
  onboarding: boolean;
  syncing: boolean;
  failed: boolean;
  onSync(): void;
  onSkip(): void;
  onInvite(): void;
}) {
  const label = onboarding ? 'Check my contacts' : 'Sync now';
  const online = useOnline();
  return (
    <>
      <OfflineHint id="contacts-offline">Checking contacts needs a connection.</OfflineHint>
      <Button
        size="lg"
        disabled={syncing || !online}
        onClick={onSync}
        aria-describedby={offlineDescription(online, 'contacts-offline')}
      >
        {syncing ? <Spinner label="Checking" /> : <RefreshCw aria-hidden />}
        {syncing ? 'Checking…' : label}
      </Button>
      {onboarding ? (
        <Button
          variant="ghost"
          className="text-muted-foreground"
          onClick={onSkip}
          disabled={syncing}
        >
          {failed ? CONTACTS_OFF_COPY.secondary : 'Skip for now'}
        </Button>
      ) : (
        <Button variant="outline" onClick={onInvite}>
          <UserPlus aria-hidden />
          Invite friends
        </Button>
      )}
    </>
  );
}

/** The people the sync found: avatars and their names. */
function FoundPeople({ names, line }: { names: readonly string[]; line: string | null }) {
  if (!line) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border px-4 py-6 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-muted">
          <UserPlus className="size-6 text-muted-foreground" aria-hidden />
        </span>
        <p className="text-sm text-muted-foreground">
          Friends see your shelf once they’ve saved your number, so the invite asks them to.
        </p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3 rounded-xl border p-4">
      <div className="flex flex-wrap gap-2">
        {names.slice(0, AVATARS_SHOWN).map((name, i) => (
          <PersonAvatar key={`${i}-${name}`} name={name} size="lg" />
        ))}
      </div>
      <p className="font-medium">{line}</p>
    </div>
  );
}

function PrivacyPoints() {
  return (
    <div className="flex flex-col gap-4 rounded-xl border p-4">
      <PrivacyPoint icon={Lock} title="Only numbers are checked">
        Names and the rest of your address book never leave your phone.
      </PrivacyPoint>
      <PrivacyPoint icon={EyeOff} title="Owners don’t see who saved them">
        Matching is one-way. If you have someone’s number, you see the books they share.
      </PrivacyPoint>
      <PrivacyPoint icon={Sparkles} title="Names you know">
        People show up under the names you saved them as.
      </PrivacyPoint>
    </div>
  );
}

function SyncError({
  message,
  syncing,
  onRetry,
}: {
  message: string;
  syncing: boolean;
  onRetry(): void;
}) {
  return (
    <div
      role="alert"
      className="flex items-center gap-2 rounded-lg border border-amber-500/50 bg-amber-500/10 p-3"
    >
      <CircleAlert className="size-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden />
      <p className="flex-1 text-sm">{message}</p>
      <Button variant="outline" size="sm" disabled={syncing} onClick={onRetry}>
        <RotateCw aria-hidden />
        Retry
      </Button>
    </div>
  );
}

/** From Me: how many people were matched, when, who's new, and the people themselves. */
function CircleSummary({ newLine }: { newLine: string | null }) {
  const linkCount = useContactsStore((s) => s.linkCount);
  const lastSyncedAt = useContactsStore((s) => s.lastSyncedAt);
  const { links } = useLinks();
  return (
    <>
      {lastSyncedAt ? (
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="success">
            <Check aria-hidden />
            {peopleOnLendShelf(linkCount)}
          </Badge>
          <span className="text-xs text-muted-foreground">Checked {timeAgo(lastSyncedAt)}</span>
          {newLine ? <p className="w-full text-sm">{newLine}</p> : null}
        </div>
      ) : null}
      {links.length ? (
        <section aria-labelledby="people-on-lendshelf" className="flex flex-col gap-1">
          <h2 id="people-on-lendshelf" className="text-base font-semibold">
            People on LendShelf
          </h2>
          <div className="-mx-2 flex flex-col">
            {links.map((l) => (
              <ListRow
                key={l.ownerId}
                to={`/person/${l.ownerId}`}
                leading={<PersonAvatar name={l.displayName} />}
                title={l.displayName}
                subtitle={formatPhone(l.ownerPhone)}
              />
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}

function PrivacyPoint({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted">
        <Icon className="size-4 text-muted-foreground" aria-hidden />
      </span>
      <div className="flex flex-1 flex-col gap-0.5">
        <p className="text-sm font-medium">{title}</p>
        <p className="text-sm text-muted-foreground">{children}</p>
      </div>
    </div>
  );
}
