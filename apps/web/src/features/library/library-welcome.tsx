import { libraryWelcomeLine } from '@lendshelf/core/features/first-run/first-run';
import { useLinks } from '@lendshelf/core/hooks/use-links';
import { Keyboard, PenLine, ScanBarcode, Search } from 'lucide-react';
import { Link } from 'react-router';

import { Button } from '@/components/ui/button';
import { useCanScan } from '@/features/add/barcode-camera';

/** Phones and tablets: a touch screen with a camera on the back. */
function isTouchDevice(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
}

/**
 * First-run state for My books (E2a). On phones (Android and iPhone alike) it leads with
 * scanning, which works in every phone browser now (native reader or the bundled one); on
 * computers it leads with search. Typing the book in is always there.
 */
export function LibraryWelcome() {
  const canScan = useCanScan();
  const scanFirst = canScan && isTouchDevice();
  const { links } = useLinks();
  const line = libraryWelcomeLine(links.map((l) => l.displayName));
  return (
    <div className="flex justify-center px-2 py-10">
      <div className="flex w-full max-w-sm flex-col items-center gap-6 text-center">
        <span className="flex size-20 items-center justify-center rounded-3xl bg-primary text-primary-foreground shadow-lg shadow-black/20">
          <ScanBarcode aria-hidden className="size-9" />
        </span>
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-bold tracking-tight">Scan your shelf</h2>
          <p className="text-base leading-6 text-muted-foreground">
            Point your camera at the barcode on the back of each book. We fill in the title, author
            and cover.
          </p>
          <p className="text-sm leading-5">{line}</p>
        </div>
        <div className="flex w-full flex-col gap-2">
          {scanFirst ? (
            <Button size="lg" asChild>
              <Link to="/add?mode=scan">
                <ScanBarcode aria-hidden />
                Scan barcodes
              </Link>
            </Button>
          ) : null}
          <Button size="lg" variant={scanFirst ? 'outline' : 'default'} asChild>
            <Link to="/add?mode=search">
              <Search aria-hidden />
              Search for a book
            </Link>
          </Button>
          <Button variant="outline" size="lg" asChild>
            <Link to="/add?mode=manual">
              <PenLine aria-hidden />
              Type it in
            </Link>
          </Button>
        </div>
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Keyboard aria-hidden className="size-3.5" />
          No barcode? Search by title or type the details.
        </p>
      </div>
    </div>
  );
}
