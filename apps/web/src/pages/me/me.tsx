import { newPeopleLine } from '@lendshelf/core/features/contacts/resync';
import { meContactsDetail } from '@lendshelf/core/features/first-run/first-run';
import { useInvite } from '@lendshelf/core/features/invite/use-invite';
import { readingSummary, splitReadings } from '@lendshelf/core/features/reading/reading';
import { useAuth, useMyProfile } from '@lendshelf/core/hooks/use-auth';
import { useMyReadings } from '@lendshelf/core/hooks/use-readings';
import { timeAgo } from '@lendshelf/core/lib/dates';
import { formatPhone } from '@lendshelf/core/lib/phone';
import { useContactsStore } from '@lendshelf/core/stores/contacts';
import {
  BookOpen,
  Download,
  FolderCog,
  Heart,
  Info,
  MapPin,
  Pencil,
  Phone,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';

import { Page } from '@/components/page';
import { PersonAvatar } from '@/components/person-avatar';
import { Section } from '@/components/section';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Spinner } from '@/components/ui/misc';
import { peopleOnLendShelf, useManualSync } from '@/features/contacts/use-manual-sync';
import { ExportDialog } from '@/features/export/export-dialog';
import { AppearanceSection } from '@/features/me/appearance-section';
import { DeleteAccountButton } from '@/features/me/delete-account-dialog';
import { EditProfileDialog } from '@/features/me/edit-profile-dialog';
import { NotificationsSection } from '@/features/me/notifications-section';
import { SettingsCard, SettingsRow } from '@/features/me/settings-row';
import { SignOutButton } from '@/features/me/sign-out-button';
import { InstallSection } from '@/features/pwa/install-entry';
import { hasContactPicker } from '@/features/contacts/contact-picker';
import { useOnline } from '@/lib/use-online';

/** What Sync now says before any sync: Android Chrome can pick contacts, other browsers can't. */
function noSyncLine(): string {
  if (hasContactPicker()) return 'Choose or add people under Your contacts';
  return 'Web has no address book: add numbers under Your contacts';
}

export default function MePage() {
  const { user } = useAuth();
  const { profile } = useMyProfile();
  const { readings, loading: readingsLoading } = useMyReadings();
  const split = splitReadings(readings);
  const readingDetail = readingsLoading
    ? 'Books you’re reading and have read'
    : readingSummary(split.now.length, split.read.length);
  const syncing = useContactsStore((s) => s.syncing);
  const linkCount = useContactsStore((s) => s.linkCount);
  const lastSyncedAt = useContactsStore((s) => s.lastSyncedAt);
  const skippedRemovals = useContactsStore((s) => s.skippedRemovals);
  const permission = useContactsStore((s) => s.permission);
  const manualCount = useContactsStore((s) => s.manualContacts.length);
  const [editing, setEditing] = useState(false);
  const [exporting, setExporting] = useState(false);
  /** The last manual sync's result, inline under Sync now ("2 new: Zoya, Kabir"). */
  const [syncLine, setSyncLine] = useState<string | null>(null);
  const manualSync = useManualSync();
  const invite = useInvite();
  const navigate = useNavigate();
  const online = useOnline();

  const resync = async () => {
    setSyncLine(null);
    const res = await manualSync.sync();
    if (res.status === 'error') {
      setSyncLine(res.message);
      toast.error(res.message);
      return;
    }
    if (res.status !== 'synced') {
      // No contacts added yet: the contacts page is where they're added.
      void navigate('/contacts');
      return;
    }
    // Nothing was removed; the "look incomplete" dialog asks what to do and reports the result.
    if (res.skippedRemovals > 0) return;
    const saved = useContactsStore.getState().nameByPhone;
    const fresh = newPeopleLine(
      res.newLinks.map((l) => saved[l.ownerPhone] ?? l.name ?? formatPhone(l.ownerPhone))
    );
    const people = peopleOnLendShelf(res.links.length);
    setSyncLine(fresh ?? `No one new · ${people}`);
    toast.success(`Contacts synced · ${people}`);
  };

  const contactsDetail = meContactsDetail({
    hasAddressBook: false,
    permission,
    linkCount,
    checkedAgo: lastSyncedAt ? timeAgo(lastSyncedAt) : null,
    skippedRemovals,
    manualCount,
  });

  return (
    <Page title="Me" width="narrow">
      {/* Profile */}
      <Card className="gap-0 divide-y p-0">
        <div className="flex items-center gap-4 p-4">
          <PersonAvatar name={profile?.name} size="lg" />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="truncate text-lg font-semibold">{profile?.name ?? '—'}</p>
            {user?.phoneNumber ? (
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Phone className="size-3" aria-hidden />
                {formatPhone(user.phoneNumber)}
              </p>
            ) : null}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setEditing(true)}
            disabled={!profile}
            aria-label="Edit profile"
          >
            <Pencil aria-hidden />
            Edit
          </Button>
        </div>
        <div className="flex items-start gap-3 px-4 py-3">
          <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Pickup note
            </p>
            {profile?.pickupNote ? (
              <p className="whitespace-pre-line text-sm">{profile.pickupNote}</p>
            ) : (
              <button
                type="button"
                onClick={() => setEditing(true)}
                disabled={!profile}
                className="self-start rounded-sm text-left text-sm text-muted-foreground hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                Add where and when people can pick up books
              </button>
            )}
          </div>
        </div>
      </Card>

      <Section title="Contacts">
        <SettingsCard>
          <SettingsRow
            icon={UserPlus}
            label="Invite friends"
            detail="Share LendShelf on WhatsApp, with your number to save"
            onClick={() => void invite()}
          />
          <SettingsRow icon={Users} label="Your contacts" detail={contactsDetail} to="/contacts" />
          <SettingsRow
            icon={RefreshCw}
            label={syncing ? 'Syncing…' : 'Sync now'}
            detail={
              <span aria-live="polite">
                {online
                  ? (syncLine ?? noSyncLine())
                  : 'You’re offline. Syncing needs a connection.'}
              </span>
            }
            onClick={() => void resync()}
            disabled={syncing || !online}
            right={syncing ? <Spinner label="Syncing" /> : undefined}
          />
        </SettingsCard>
        {manualSync.element}
      </Section>

      <Section title="Library">
        <SettingsCard>
          <SettingsRow icon={BookOpen} label="Reading" detail={readingDetail} to="/reading" />
          <SettingsRow
            icon={Heart}
            label="Wishlist"
            detail="Books you’ll be told about when a friend adds them"
            to="/wishlist"
          />
          <SettingsRow
            icon={FolderCog}
            label="Collections"
            detail="Create, rename, public or private"
            to="/shelves"
          />
          <SettingsRow
            icon={Download}
            label="Export"
            detail="Download CSV or JSON"
            onClick={() => setExporting(true)}
          />
        </SettingsCard>
      </Section>

      <InstallSection />

      <NotificationsSection />

      <AppearanceSection />

      <Section title="About">
        <SettingsCard>
          <SettingsRow
            icon={ShieldCheck}
            label="Privacy policy"
            detail="What we store and how to delete it"
            to="/privacy"
          />
          <SettingsRow
            icon={ScrollText}
            label="Terms of use"
            detail="The rules you agreed to when you signed up"
            to="/terms"
          />
          <SettingsRow
            icon={Info}
            label="LendShelf"
            detail="A private lending library for friends and family"
          />
        </SettingsCard>
      </Section>

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
        <SignOutButton />
        <DeleteAccountButton />
      </div>

      <EditProfileDialog
        open={editing}
        onOpenChange={setEditing}
        name={profile?.name ?? ''}
        pickupNote={profile?.pickupNote ?? null}
      />
      <ExportDialog open={exporting} onOpenChange={setExporting} />
    </Page>
  );
}
