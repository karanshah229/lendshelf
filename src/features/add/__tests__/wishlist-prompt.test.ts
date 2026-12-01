import { listTitles, wishlistMatches, wishlistPromptCopy } from '@/features/add/wishlist-prompt';

const wish = (targetId: string, title: string, type = 'wishlist') => ({ type, targetId, title });

// UX-FLOWS E11 edge cases: adding a copy of a wishlisted Book asks to remove it from the wishlist.
describe('Remove from your wishlist after adding', () => {
  it('finds the wishlist entries for the Books just added', () => {
    const wishlist = [wish('w1', 'Dune'), wish('w2', 'Sapiens'), wish('w3', 'Emma')];
    expect(wishlistMatches(['w3', 'w9', 'w1'], wishlist)).toEqual([
      { workId: 'w1', title: 'Dune' },
      { workId: 'w3', title: 'Emma' },
    ]);
  });

  it('ignores back-watches and Books that are not on the wishlist', () => {
    expect(wishlistMatches(['w1'], [wish('w1', 'Dune', 'back')])).toEqual([]);
    expect(wishlistMatches(['w1'], [wish('w2', 'Sapiens')])).toEqual([]);
    expect(wishlistMatches([], [wish('w1', 'Dune')])).toEqual([]);
  });

  it('asks once per Book when two copies of it are added together', () => {
    expect(wishlistMatches(['w1', 'w1'], [wish('w1', 'Dune'), wish('w1', 'Dune')])).toEqual([
      { workId: 'w1', title: 'Dune' },
    ]);
  });

  it('words one book as the spec does', () => {
    expect(wishlistPromptCopy([{ workId: 'w1', title: 'Dune' }])).toEqual({
      title: 'Remove Dune from your wishlist?',
      body: 'You have your own copy now.',
      remove: 'Remove',
      keep: 'Keep on wishlist',
      removed: 'Removed from your wishlist',
    });
  });

  it('names several books in one prompt', () => {
    const copy = wishlistPromptCopy([
      { workId: 'w1', title: 'Dune' },
      { workId: 'w2', title: 'Sapiens' },
    ]);
    expect(copy.title).toBe('Remove 2 books from your wishlist?');
    expect(copy.body).toBe('You have your own copies of Dune and Sapiens now.');
    expect(copy.removed).toBe('Removed 2 books from your wishlist');
  });

  it('lists titles in plain words and shortens long lists', () => {
    expect(listTitles([])).toBe('');
    expect(listTitles(['Dune'])).toBe('Dune');
    expect(listTitles(['Dune', 'Sapiens'])).toBe('Dune and Sapiens');
    expect(listTitles(['Dune', 'Sapiens', 'Emma'])).toBe('Dune, Sapiens and Emma');
    expect(listTitles(['Dune', 'Sapiens', 'Emma', 'Ulysses', 'Kim'])).toBe(
      'Dune, Sapiens and 3 more'
    );
  });
});
