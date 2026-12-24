import { leavingMessage, openWhatsApp } from '@lendshelf/core/features/loans/messages';
import { useLoanPeople } from '@lendshelf/core/features/loans/use-loan-people';
import { deleteAccountAndSignOut } from '@lendshelf/core/features/me/account';
import {
  DELETE_CONFIRMATION,
  isDeleteConfirmed,
} from '@lendshelf/core/features/me/delete-confirmation';
import {
  deleteCheckIntro,
  deletePrecheck,
  openRequestsLine,
  outWithFriendsLine,
} from '@lendshelf/core/features/me/delete-precheck';
import { shortName } from '@lendshelf/core/features/shared/people';
import { useMyLoans } from '@lendshelf/core/hooks/use-loans';
import { useSessionStore } from '@lendshelf/core/stores/session';
import { Download, MessageCircle, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/misc';
import { OfflineHint, offlineDescription } from '@/components/offline';
import { ExportDialog } from '@/features/export/export-dialog';

import { toastError } from '@/lib/toast';
import { useOnline } from '@/lib/use-online';

/** Short name for UI labels; never cuts "Dr. Mehta" to "Dr.". */
const first = shortName;

/**
 * "Delete account": a pre-check built from live loans — books out with friends with a WhatsApp
 * button each, books I have, open requests, Export — then the typed "DELETE".
 */
export function DeleteAccountButton() {
  const uid = useSessionStore((s) => s.user?.uid) ?? '';
  const { asOwner, asBorrower } = useMyLoans();
  const check = useMemo(() => deletePrecheck(uid, asOwner, asBorrower), [uid, asOwner, asBorrower]);
  const people = useLoanPeople(
    useMemo(() => [...check.outWithFriends, ...check.borrowing], [check])
  );

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<'check' | 'confirm'>('check');
  const [exporting, setExporting] = useState(false);
  const [typed, setTyped] = useState('');
  const [deleting, setDeleting] = useState(false);
  const confirmed = isDeleteConfirmed(typed);
  const online = useOnline();

  const onOpenChange = (o: boolean) => {
    if (deleting) return;
    setOpen(o);
    if (!o) {
      setTyped('');
      setStep('check');
    }
  };

  const remove = async () => {
    if (!confirmed || deleting) return;
    setDeleting(true);
    try {
      await deleteAccountAndSignOut();
      toast.success('Your account and data were deleted');
    } catch (e) {
      toastError(e, 'Couldn’t delete your account. Please try again.');
      setDeleting(false);
    }
  };

  return (
    <>
      <AlertDialog open={open} onOpenChange={onOpenChange}>
        <AlertDialogTrigger asChild>
          <Button variant="ghost" className="text-destructive hover:text-destructive">
            <Trash2 aria-hidden />
            Delete account
          </Button>
        </AlertDialogTrigger>
        {step === 'check' ? (
          <AlertDialogContent className="max-w-lg">
            <AlertDialogHeader>
              <AlertDialogTitle>Before you delete your account</AlertDialogTitle>
              <AlertDialogDescription>{deleteCheckIntro(check)}</AlertDialogDescription>
            </AlertDialogHeader>
            <div className="flex max-h-[360px] flex-col gap-4 overflow-y-auto pr-2 text-sm">
              {check.outWithFriends.length ? (
                <div className="flex flex-col gap-2">
                  <p>{outWithFriendsLine(check.outWithFriends.length)}</p>
                  <ul className="flex flex-col gap-2">
                    {check.outWithFriends.map((l) => {
                      const name = people.name(l);
                      const phone = people.phone(l);
                      return (
                        <li
                          key={l.id}
                          className="flex items-center gap-2 rounded-lg border px-3 py-1.5"
                        >
                          <span className="line-clamp-2 flex-1">
                            <span className="font-semibold">{l.title}</span> · with {first(name)}
                          </span>
                          {phone ? (
                            <Button
                              variant="outline"
                              size="sm"
                              aria-label={`Tell ${first(name)} on WhatsApp`}
                              onClick={() =>
                                void openWhatsApp(
                                  phone,
                                  leavingMessage({
                                    borrowerName: people.greetName(l),
                                    title: l.title,
                                  })
                                )
                              }
                            >
                              <MessageCircle
                                className="text-[#128C7E] dark:text-[#25D366]"
                                aria-hidden
                              />
                              Tell {first(name)}
                            </Button>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}
              {check.borrowing.map((l) => (
                <p key={l.id}>
                  You have <span className="font-semibold">{l.title}</span> from{' '}
                  {first(people.name(l))}. They’ll see that you left; your name stays on their
                  record.
                </p>
              ))}
              {check.lentToNonApp.length ? (
                <p>
                  {check.lentToNonApp.length === 1
                    ? `“${check.lentToNonApp[0]!.title}”, lent to someone who isn’t on LendShelf, is`
                    : `${check.lentToNonApp.length} books lent to people who aren’t on LendShelf are`}{' '}
                  deleted with your account.
                </p>
              ) : null}
              {check.openRequests ? <p>{openRequestsLine(check.openRequests)}</p> : null}
              <div className="flex flex-col items-start gap-2">
                <p>Export your books and loan history first.</p>
                <Button
                  variant="outline"
                  aria-label="Export your books and loan history"
                  onClick={() => {
                    setOpen(false);
                    setExporting(true);
                  }}
                >
                  <Download aria-hidden />
                  Export
                </Button>
              </div>
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <Button variant="destructive" onClick={() => setStep('confirm')}>
                Continue
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        ) : (
          <AlertDialogContent>
            <form
              className="grid gap-4"
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                void remove();
              }}
            >
              <AlertDialogHeader>
                <AlertDialogTitle>Delete your account?</AlertDialogTitle>
                <AlertDialogDescription>
                  This permanently removes your books, collections, reviews, wishlist, contact
                  matches and profile. People who have your books see that you left LendShelf.
                  People who lent you a book keep your name and number so they can get it back. This
                  can’t be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <div className="flex flex-col gap-2">
                <Label htmlFor="delete-confirm" className="block text-sm font-normal leading-5">
                  Type <span className="font-mono font-semibold">{DELETE_CONFIRMATION}</span> to
                  confirm.
                </Label>
                <Input
                  id="delete-confirm"
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  placeholder={DELETE_CONFIRMATION}
                  autoCapitalize="characters"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  disabled={deleting}
                  autoFocus
                />
              </div>
              <OfflineHint id="delete-offline">
                Deleting your account needs a connection.
              </OfflineHint>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
                {/* A plain Button (not AlertDialogAction) so the dialog stays open while deleting. */}
                <Button
                  type="submit"
                  variant="destructive"
                  disabled={!confirmed || deleting || !online}
                  aria-describedby={offlineDescription(online, 'delete-offline')}
                >
                  {deleting ? <Spinner label="Deleting" /> : null}
                  {deleting ? 'Deleting…' : 'Delete everything'}
                </Button>
              </AlertDialogFooter>
            </form>
          </AlertDialogContent>
        )}
      </AlertDialog>
      <ExportDialog open={exporting} onOpenChange={setExporting} />
    </>
  );
}
