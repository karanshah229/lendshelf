/**
 * The feature tour: a short set of cards on what LendShelf does. Shown once after onboarding
 * (Find your people → tour → Home) and any time from Me › Take the tour. Unlike setup, it can be
 * replayed: seeing it only stops the automatic showing.
 */
import type { Href } from 'expo-router';
import {
  ArrowLeftRight,
  BookPlus,
  Heart,
  Library,
  Search,
  Sparkles,
  Users,
  type LucideIcon,
} from 'lucide-react-native';

export interface TourCard {
  icon: LucideIcon;
  title: string;
  body: string;
  /** Opens the screen the card describes. */
  show?: { label: string; href: Href };
}

export const TOUR_CARDS: TourCard[] = [
  {
    icon: Sparkles,
    title: 'LendShelf in a minute',
    body: 'Share the books on your shelf with friends and family, borrow theirs, and always know who has what.',
  },
  {
    icon: BookPlus,
    title: 'Add your books',
    body: 'Scan the barcode, search by title, or type the details. Each book you add is a copy your circle can ask to borrow.',
    show: { label: 'Add a book', href: '/add' },
  },
  {
    icon: Users,
    title: 'Your circle',
    body: 'People from your contacts who use LendShelf. You see their books and they see yours. Nobody else does.',
    show: { label: 'See your circle', href: '/contacts' },
  },
  {
    icon: Search,
    title: 'Find and borrow',
    body: 'Search your circle’s books by title or author. Open a copy and ask to borrow it; the owner gets a request.',
    show: { label: 'Open Search', href: '/search' },
  },
  {
    icon: Library,
    title: 'Lend a book',
    body: 'Open a copy in My books and tap Lend. Pick who it’s going to and, if you like, when it’s due back.',
    show: { label: 'Open My books', href: '/my-books' },
  },
  {
    icon: ArrowLeftRight,
    title: 'Keep track of loans',
    body: 'Loans shows requests waiting for you, what you’ve lent and borrowed, and what’s due. Mark a book returned when it’s back.',
    show: { label: 'Open Loans', href: '/loans' },
  },
  {
    icon: Heart,
    title: 'Wishlist and reading',
    body: 'Save books you want to read, see what you’re reading now, and rate books when you finish them.',
    show: { label: 'Open Wishlist', href: '/wishlist' },
  },
];

/** Dismissed-store key: the tour was shown (finished or skipped) for this account on this device. */
export const tourSeenKey = (uid: string) => `tour:${uid}`;
