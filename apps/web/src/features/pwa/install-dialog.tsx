import { EllipsisVertical, Menu, Share, SquarePlus } from 'lucide-react';
import { Children, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

import type { InstallPlatform } from './use-install';

/** An icon drawn inline, the way it looks in the browser. */
function Glyph({ children, label }: { children: ReactNode; label: string }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-foreground">
      <span
        className="inline-flex size-6 items-center justify-center rounded-md border bg-muted [&_svg]:size-4"
        aria-hidden
      >
        {children}
      </span>
      {label}
    </span>
  );
}

const shareIcon = (
  <Glyph label="Share">
    <Share />
  </Glyph>
);
const addToHomeScreen = (
  <Glyph label="Add to Home Screen">
    <SquarePlus />
  </Glyph>
);

const IPHONE_SIGN_IN_NOTE =
  'The Home Screen app keeps its own sign-in, so you’ll sign in once more there with your phone number.';

/** The steps for one browser, and a note under them. */
export function installSteps(platform: InstallPlatform): { steps: ReactNode[]; note?: string } {
  switch (platform) {
    case 'ios-safari':
      return {
        steps: [
          <>Tap {shareIcon} in Safari’s toolbar. If you don’t see it, tap ⋯ first.</>,
          <>Scroll down and tap {addToHomeScreen}.</>,
          <>Leave “Open as Web App” on.</>,
          <>Tap Add. LendShelf appears on your Home Screen.</>,
        ],
        note: IPHONE_SIGN_IN_NOTE,
      };
    case 'ios-other':
      return {
        steps: [
          <>
            Tap {shareIcon}. In Chrome and Edge it’s in the address bar; in Firefox, open the menu
            first.
          </>,
          <>Tap {addToHomeScreen}. You may need to tap “More” to see it.</>,
          <>Leave “Open as Web App” on, then tap Add.</>,
        ],
        note: IPHONE_SIGN_IN_NOTE,
      };
    case 'android-manual':
    case 'android-prompt':
      return {
        steps: [
          <>
            Open the browser’s menu:{' '}
            <Glyph label="in Chrome">
              <EllipsisVertical />
            </Glyph>
            ,{' '}
            <Glyph label="in Samsung Internet and Firefox">
              <Menu />
            </Glyph>
            .
          </>,
          <>Tap “Install app” or “Add to Home screen”.</>,
          <>Tap Install. LendShelf appears with your other apps.</>,
        ],
        note: 'You stay signed in: the app shares this browser’s sign-in.',
      };
    case 'desktop-prompt':
      return {
        steps: [<>Click the install icon at the right end of the address bar, then Install.</>],
      };
    case 'unsupported':
      return {
        steps: [
          <>
            Open {window.location.host} in Safari on an iPhone or iPad, or in Chrome on Android or a
            computer.
          </>,
          <>Then use Install app on the Me page.</>,
        ],
      };
  }
}

/** How to install LendShelf on this browser, for when there is no prompt to show. */
export function InstallDialog({
  open,
  onOpenChange,
  platform,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  platform: InstallPlatform;
}) {
  const { steps, note } = installSteps(platform);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Install LendShelf</DialogTitle>
          <DialogDescription>
            Open it from your home screen like any other app, even with no connection.
          </DialogDescription>
        </DialogHeader>
        <ol className="flex list-decimal flex-col gap-3 pl-5 text-sm leading-7 marker:font-semibold">
          {Children.toArray(steps.map((step) => <li>{step}</li>))}
        </ol>
        {note ? <p className="rounded-lg bg-muted px-3 py-2 text-sm">{note}</p> : null}
        <DialogFooter>
          <Button className="min-h-12" onClick={() => onOpenChange(false)}>
            Got it
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
