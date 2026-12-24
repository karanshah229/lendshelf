import { needsYouBadge } from '@lendshelf/core/features/loans/needs-you';
import { useNeedsYou } from '@lendshelf/core/features/loans/use-needs-you';
import { usePushRegistration } from '@lendshelf/core/features/me/use-push-registration';
import { useMyProfile } from '@lendshelf/core/hooks';
import { cn } from '@lendshelf/core/lib/utils';
import {
  ArrowLeftRight,
  BookHeart,
  House,
  Library,
  Plus,
  Search,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { useEffect } from 'react';
import { Link, NavLink, Outlet, ScrollRestoration } from 'react-router';

import { OfflineBanner } from '@/components/offline';
import { PersonAvatar } from '@/components/person-avatar';
import { Button } from '@/components/ui/button';
import { setAppBadge } from '@/features/push/badge';
import { PushAskToast } from '@/features/push/push-ask-toast';
import { usePersistentStorage } from '@/features/pwa/persistent-storage';
import { useTyping } from '@/lib/use-typing';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const NAV: NavItem[] = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/my-books', label: 'My books', icon: Library },
  { to: '/search', label: 'Browse', icon: Search },
  { to: '/loans', label: 'Loans', icon: ArrowLeftRight },
  { to: '/me', label: 'Me', icon: UserRound },
];

/**
 * The signed-in app: a sidebar on wide screens and a bottom bar on phones, around the page.
 * The Loans item, the tab title and the app icon's badge show how many things need you.
 */
export function AppShell() {
  const { cards } = useNeedsYou();
  const badge = needsYouBadge(cards);
  const { profile } = useMyProfile();
  usePersistentStorage();
  // Refreshes this device's web push token when notifications are already allowed.
  usePushRegistration();
  // The on-screen keyboard is up: the tab bar would sit on top of it (see useTyping).
  const typing = useTyping();

  useEffect(() => {
    const base = document.title.replace(/^\(\d+\+?\)\s*/, '');
    document.title = cards.length ? `(${badge}) ${base}` : base;
  });

  useEffect(() => setAppBadge(cards.length), [cards.length]);

  const loansLabel = cards.length
    ? `Loans, ${cards.length} need${cards.length === 1 ? 's' : ''} you`
    : 'Loans';

  return (
    <div className="flex min-h-dvh">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-background px-3 py-2 focus:not-sr-only focus:fixed focus:left-2 focus:top-2"
      >
        Skip to content
      </a>
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-6 border-r bg-muted/20 p-4 md:flex">
        <Link to="/" className="flex items-center gap-2 px-2 pt-1 text-lg font-semibold">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <BookHeart className="size-4" aria-hidden />
          </span>
          LendShelf
        </Link>
        <Button asChild>
          <Link to="/add">
            <Plus />
            Add a book
          </Link>
        </Button>
        <nav aria-label="Main" className="flex flex-col gap-1">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              aria-label={item.to === '/loans' ? loansLabel : undefined}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                  isActive && 'bg-accent text-foreground'
                )
              }
            >
              <item.icon className="size-4" aria-hidden />
              <span className="flex-1">{item.label}</span>
              {item.to === '/loans' && badge ? (
                <span className="min-w-5 rounded-full bg-destructive px-1.5 text-center text-xs font-semibold leading-5 text-destructive-foreground">
                  {badge}
                </span>
              ) : null}
            </NavLink>
          ))}
        </nav>
        {profile ? (
          <Link
            to="/me"
            className="mt-auto flex items-center gap-3 rounded-md p-2 text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <PersonAvatar name={profile.name} size="sm" />
            <span className="truncate font-medium">{profile.name}</span>
          </Link>
        ) : null}
      </aside>

      <main id="main" className="min-w-0 flex-1">
        <OfflineBanner className="sticky top-0 z-30" />
        <PushAskToast />
        <Outlet />
      </main>

      <nav
        aria-label="Main"
        className={cn(
          'fixed inset-x-0 bottom-0 z-40 flex border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden',
          typing && 'hidden'
        )}
      >
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            aria-label={item.to === '/loans' ? loansLabel : undefined}
            className={({ isActive }) =>
              cn(
                'relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-muted-foreground',
                isActive && 'text-foreground'
              )
            }
          >
            <item.icon className="size-5" aria-hidden />
            {item.label}
            {item.to === '/loans' && badge ? (
              <span className="absolute left-1/2 top-1 ml-2 min-w-4 rounded-full bg-destructive px-1 text-center text-[10px] font-semibold leading-4 text-destructive-foreground">
                {badge}
              </span>
            ) : null}
          </NavLink>
        ))}
      </nav>
      <ScrollRestoration />
    </div>
  );
}
