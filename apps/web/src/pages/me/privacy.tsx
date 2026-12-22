import { useSessionStore } from '@lendshelf/core/stores/session';
import {
  ArrowLeft,
  BookOpen,
  Contact,
  Eye,
  Phone,
  Share2,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';

import { useDocumentTitle } from '@/components/page';
import { Button } from '@/components/ui/button';

const UPDATED = '28 November 2026';

function PolicySection({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 rounded-xl border bg-card p-5">
      <h2 className="flex items-center gap-3 text-base font-semibold">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted">
          <Icon className="size-4 text-muted-foreground" aria-hidden />
        </span>
        {title}
      </h2>
      <div className="flex flex-col gap-2 text-sm leading-6 text-muted-foreground">{children}</div>
    </section>
  );
}

function Bullets({ children }: { children: ReactNode }) {
  return <ul className="flex list-disc flex-col gap-2 pl-5">{children}</ul>;
}

/**
 * Plain-English privacy policy. Public: it opens signed out too, outside the app shell, so it
 * has its own simple layout and a way back.
 */
export default function PrivacyPage() {
  useDocumentTitle('Privacy policy');
  const navigate = useNavigate();
  const signedIn = useSessionStore((s) => !!s.user);
  const goBack = () => {
    if (window.history.state?.idx > 0) void navigate(-1);
    else void navigate(signedIn ? '/me' : '/');
  };

  return (
    <main className="min-h-dvh bg-muted/30">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-6 md:py-10">
        <header className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={goBack} aria-label="Back" className="-ml-2">
            <ArrowLeft />
          </Button>
          <span className="text-sm font-medium text-muted-foreground">Privacy policy</span>
        </header>

        <div className="flex flex-col gap-2 px-1">
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Your data on LendShelf</h1>
          <p className="text-sm leading-6 text-muted-foreground">
            LendShelf is a private lending library for friends and family. We keep only what the app
            needs to work, we don’t sell or share it, and there are no ads or trackers. Last updated{' '}
            {UPDATED}.
          </p>
        </div>

        <PolicySection icon={Phone} title="Your phone number and name">
          <p>
            You sign in with your phone number and an SMS code. We store your number so people who
            have it saved can find you, plus the name and optional pickup note you enter.
          </p>
          <p>
            Your number is shown only to people you lend to or borrow from, so you can talk on
            WhatsApp.
          </p>
        </PolicySection>

        <PolicySection icon={Contact} title="Your contacts">
          <Bullets>
            <li>
              When you sync, the app sends the phone numbers in your contacts to our server to check
              which of them use LendShelf. Names and other details never leave your phone.
            </li>
            <li>
              We keep only the matches (people already on LendShelf). All other numbers are thrown
              away straight after the check; your address book is never stored.
            </li>
            <li>Matching is one-way: people don’t learn that you saved their number.</li>
          </Bullets>
        </PolicySection>

        <PolicySection icon={BookOpen} title="Books, loans and reviews">
          <Bullets>
            <li>Your books and collections, including which ones are public, private or hidden.</li>
            <li>
              Loans: who has which book, due dates and any message sent with a borrow request. Only
              you and the other person see who has a book; your contacts just see “Lent out”.
            </li>
            <li>Reviews and star ratings, visible to you and people who have your number saved.</li>
            <li>
              The books you’re reading and have read, with the dates you started and finished.
              People who have your number saved can see them unless you turn that off in Me →
              Reading.
            </li>
            <li>Your wishlist and “tell me when it’s back” alerts, visible only to you.</li>
            <li>A device token for push notifications, if you allow them.</li>
          </Bullets>
        </PolicySection>

        <PolicySection icon={Eye} title="Who can see what">
          <p>
            People who have your number saved see the books on your public collections, your name,
            pickup note and, unless you turn it off, your reading. Private collections and hidden
            books are visible only to you.
          </p>
        </PolicySection>

        <PolicySection icon={Share2} title="Services we use">
          <p>
            Data is stored with Google Firebase. Book details and covers come from Open Library and
            Google Books (we send them an ISBN or search text, never your personal details). Push
            notifications go through Expo’s push service. Chats happen in WhatsApp, under WhatsApp’s
            own policy.
          </p>
        </PolicySection>

        <PolicySection icon={Trash2} title="Export and deletion">
          <p>
            You can export your books, loans and reviews as CSV or JSON from the Me tab at any time.
          </p>
          <p>
            Deleting your account (Me → Delete account) removes your profile, number, books,
            collections, reviews, wishlist and contact matches straight away. People who lent you a
            book keep your name and number on that loan so they can get it back; open loans you
            owned are closed.
          </p>
        </PolicySection>
      </div>
    </main>
  );
}
