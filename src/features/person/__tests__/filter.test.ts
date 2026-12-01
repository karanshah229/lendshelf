import {
  filterPersonItems,
  isAvailableNow,
  personFilterOptions,
  showPersonSearch,
} from '@/features/person/filter';

const copy = (
  title: string,
  authors: string[],
  loanState = 'available',
  visibility = 'lendable'
) => ({ id: title, title, authors, loanState, visibility });

const items = [
  copy('Sapiens', ['Yuval Noah Harari']),
  copy('The Hobbit', ['J. R. R. Tolkien'], 'lent'),
  copy('Malgudi Days', ['R. K. Narayan'], 'available', 'notLending'),
  copy('The Alchemist', ['Paulo Coelho']),
];

describe('Person page filter', () => {
  it('shows the search bar only for more than 6 books', () => {
    expect(showPersonSearch(6)).toBe(false);
    expect(showPersonSearch(7)).toBe(true);
  });

  it('counts available copies as lendable and on the shelf', () => {
    expect(items.filter(isAvailableNow).map((i) => i.title)).toEqual(['Sapiens', 'The Alchemist']);
    expect(personFilterOptions(items)).toEqual([
      { key: 'all', label: 'All', count: 4 },
      { key: 'available', label: 'Available now', count: 2 },
    ]);
  });

  it('returns everything for All with no query', () => {
    expect(filterPersonItems(items, { query: '', filter: 'all' })).toEqual(items);
  });

  it('keeps only available copies for Available now', () => {
    expect(
      filterPersonItems(items, { query: '', filter: 'available' }).map((i) => i.title)
    ).toEqual(['Sapiens', 'The Alchemist']);
  });

  it('matches title or author, ignoring case and accents', () => {
    expect(filterPersonItems(items, { query: 'tolkien', filter: 'all' }).map((i) => i.id)).toEqual([
      'The Hobbit',
    ]);
    expect(filterPersonItems(items, { query: 'ALCHÉMIST', filter: 'all' })).toHaveLength(1);
  });

  it('applies the chip and the query together', () => {
    expect(filterPersonItems(items, { query: 'hobbit', filter: 'available' })).toEqual([]);
  });
});
