import type { AvailabilityTone } from '@/features/wishlist/availability';
import {
  filterWishlist,
  showWishlistSearch,
  wishlistFilterOptions,
} from '@/features/wishlist/filter';

const want = (title: string, tone: AvailabilityTone) => ({
  watch: { title },
  availability: { tone },
});
const waiting = (title: string, owner: string) => ({ title, people: [owner] });

const rows = [
  want('Sapiens', 'available'),
  want('Dune', 'lent'),
  want('Atomic Habits', 'available'),
  want('Circe', 'none'),
];
const back = [waiting('The Hobbit', 'Asha Rao'), waiting('Siddhartha', 'Ravi Menon')];

const titles = (r: { rows: typeof rows; back: typeof back }) => ({
  rows: r.rows.map((x) => x.watch.title),
  back: r.back.map((x) => x.title),
});

describe('Wishlist filter', () => {
  it('shows the search bar only for more than 6 entries', () => {
    expect(showWishlistSearch(6)).toBe(false);
    expect(showWishlistSearch(7)).toBe(true);
  });

  it('counts each chip', () => {
    expect(wishlistFilterOptions(rows, back)).toEqual([
      { key: 'all', label: 'All', count: 6 },
      { key: 'available', label: 'Available now', count: 2 },
      { key: 'waiting', label: 'Waiting', count: 2 },
    ]);
  });

  it('keeps both sections for All', () => {
    expect(titles(filterWishlist(rows, back, { query: '', filter: 'all' }))).toEqual({
      rows: ['Sapiens', 'Dune', 'Atomic Habits', 'Circe'],
      back: ['The Hobbit', 'Siddhartha'],
    });
  });

  it('Available now keeps available wishlist books only', () => {
    expect(titles(filterWishlist(rows, back, { query: '', filter: 'available' }))).toEqual({
      rows: ['Sapiens', 'Atomic Habits'],
      back: [],
    });
  });

  it('Waiting keeps the copies coming back only', () => {
    expect(titles(filterWishlist(rows, back, { query: '', filter: 'waiting' }))).toEqual({
      rows: [],
      back: ['The Hobbit', 'Siddhartha'],
    });
  });

  it('searches titles in both sections and owners of copies coming back', () => {
    expect(titles(filterWishlist(rows, back, { query: 'hobbit', filter: 'all' }))).toEqual({
      rows: [],
      back: ['The Hobbit'],
    });
    expect(titles(filterWishlist(rows, back, { query: 'ravi', filter: 'all' }))).toEqual({
      rows: [],
      back: ['Siddhartha'],
    });
    expect(titles(filterWishlist(rows, back, { query: 'dune', filter: 'available' }))).toEqual({
      rows: [],
      back: [],
    });
  });
});
