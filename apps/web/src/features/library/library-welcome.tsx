import { libraryWelcomeLine } from '@lendshelf/core/features/first-run/first-run';
import { useLinks } from '@lendshelf/core/hooks/use-links';
import { Keyboard, PenLine, ScanBarcode, Search } from 'lucide-react';
import { Link } from 'react-router';

import { Button } from '@/components/ui/button';

/**
 * First-run state for My books (E2a). The web leads with search, as the Expo web build does;
 * the second button types the book in.
 */
export function LibraryWelcome() {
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
          <Button size="lg" asChild>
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
