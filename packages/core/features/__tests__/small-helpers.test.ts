import { cleanDescription } from '../book/description';
import { editionRows, editionSummary, formatLabel, languageName } from '../copy/edition';
import { countByOwner, popularInCircle } from '../discover/highlights';
import { groupItemsByShelf } from '../person/group-by-shelf';
import {
  isRating,
  ratingDistribution,
  reviewFields,
  starFills,
  validateReview,
} from '../reviews/review-logic';
import { capitalize, initials, joinNames, shortName } from '../shared/people';
import { wishlistAvailability } from '../wishlist/availability';
import type { CopySummary } from '../book/circle-copies';

describe('edition', () => {
  it('labels formats and languages', () => {
    expect(formatLabel('hardcover')).toBe('Hardcover');
    expect(formatLabel(null)).toBeNull();
    expect(languageName('en')).toBe('English');
    expect(languageName('eng')).toBe('English');
    expect(languageName('Marathi')).toBe('Marathi');
    expect(languageName('xx')).toBe('XX');
    expect(languageName('  ')).toBeNull();
    expect(editionSummary({ format: 'paperback', language: 'hi' })).toBe('Paperback · Hindi');
    expect(editionSummary({ format: null, language: null })).toBeNull();
  });

  it('shows the ISBN to the owner only (G15)', () => {
    const item = { format: 'paperback' as const, language: 'en', isbn: '9780735211292' };
    expect(editionRows(item, 'owner')).toEqual([
      { key: 'format', label: 'Format', value: 'Paperback' },
      { key: 'language', label: 'Language', value: 'English' },
      { key: 'isbn', label: 'ISBN', value: '9780735211292' },
    ]);
    expect(editionRows(item, 'viewer')).toEqual([
      { key: 'format', label: 'Format', value: 'Paperback' },
      { key: 'language', label: 'Language', value: 'English' },
    ]);
    expect(editionRows({ format: null, language: null, isbn: null }, 'owner')).toEqual([
      { key: 'format', label: 'Format', value: 'Not set' },
      { key: 'language', label: 'Language', value: 'Not set' },
      { key: 'isbn', label: 'ISBN', value: '—' },
    ]);
  });
});

describe('cleanDescription', () => {
  it('strips markdown links, source notes and the footer', () => {
    const raw =
      'A **great** [story](https://x.y) about foxes ([source][1]).\r\n\r\n----------\nAlso contained in:\n- [Other](https://a)\n\n[1]: https://src';
    expect(cleanDescription(raw)).toBe('A great story about foxes.');
    expect(cleanDescription('   ')).toBeNull();
    expect(cleanDescription(null)).toBeNull();
  });

  it('cuts at a dashed rule only when the dashes stand on their own line', () => {
    expect(cleanDescription('')).toBeNull();
    expect(cleanDescription(' \n\t ')).toBeNull();
    expect(cleanDescription('Intro\n  -----  \nFooter')).toBe('Intro');
    expect(cleanDescription('Intro\n---')).toBe('Intro');
    expect(cleanDescription('Intro\n\n \n---\n\nFooter')).toBe('Intro');
    expect(cleanDescription('Intro\n--\nMore')).toBe('Intro\n--\nMore');
    expect(cleanDescription('Intro\n---more')).toBe('Intro\n---more');
    expect(cleanDescription('Intro ---\nMore')).toBe('Intro ---\nMore');
    expect(cleanDescription('Intro\n---   x\n-----\nFooter')).toBe('Intro\n---   x');
  });

  it('unwraps links the way the old patterns did', () => {
    expect(cleanDescription('[a](b)')).toBe('a');
    expect(cleanDescription('[](b) and [a]()')).toBe('[](b) and [a]()');
    expect(cleanDescription('[a[b](u)')).toBe('a[b');
    expect(cleanDescription('[a][1] and [b][]')).toBe('a and b');
    expect(cleanDescription('[[x](y)](z)')).toBe('[x](z)');
    expect(cleanDescription('see [a] (b)')).toBe('see [a] (b)');
  });

  it('drops reference definitions, with the blank lines before them', () => {
    expect(cleanDescription('Text\n[1]: https://x more\nNext')).toBe('Text\n\nNext');
    expect(cleanDescription('Text\n[1]:\n')).toBe('Text\n[1]:');
    expect(cleanDescription('Text\n\n\n[1]: https://x\nNext')).toBe('Text\n\nNext');
    expect(cleanDescription('  [1]:\n  https://x tail\nafter')).toBe('after');
    expect(cleanDescription('a [1]: x')).toBe('a [1]: x');
  });

  it('removes spaces before punctuation and bold markers', () => {
    expect(cleanDescription('Hi   .')).toBe('Hi.');
    expect(cleanDescription('a \t, b  ! c')).toBe('a, b! c');
    expect(cleanDescription('a  b\t')).toBe('a  b');
    expect(cleanDescription('A **bold** and __strong__ word')).toBe('A bold and strong word');
  });

  it('handles long runs of the same character', () => {
    expect(cleanDescription('\n'.repeat(20000) + 'x')).toBe('x');
    expect(cleanDescription('['.repeat(20000))).toBe('['.repeat(20000));
    expect(cleanDescription(' '.repeat(20000) + '.')).toBe('.');
    expect(cleanDescription('[\n'.repeat(20000))).toBe('[\n'.repeat(19999) + '[');
    expect(cleanDescription('x' + '\n --'.repeat(20000))).toBe('x' + '\n --'.repeat(20000));
    expect(cleanDescription('[a]'.repeat(20000))).toBe('a'.repeat(10000));
  });
});

describe('popularInCircle', () => {
  const c = (id: string, workId: string, ownerId: string, title = workId) => ({
    id,
    workId,
    ownerId,
    title,
    authors: [],
  });
  it('ranks by distinct owners and needs at least two', () => {
    const res = popularInCircle([
      c('1', 'a', 'x'),
      c('2', 'a', 'x'),
      c('3', 'b', 'x'),
      c('4', 'b', 'y'),
      c('5', 'b', 'z'),
      c('6', 'c', 'x', 'Alpha'),
      c('7', 'c', 'y', 'Alpha'),
      c('8', 'd', 'y', 'Beta'),
      c('9', 'd', 'z', 'Beta'),
    ]);
    expect(res.map((r) => [r.workId, r.ownerCount])).toEqual([
      ['b', 3],
      ['c', 2],
      ['d', 2],
    ]);
    expect(popularInCircle([c('1', 'a', 'x')], { minOwners: 1, limit: 1 })).toHaveLength(1);
  });

  it('counts copies per owner', () => {
    expect([...countByOwner([{ ownerId: 'a' }, { ownerId: 'a' }, { ownerId: 'b' }])]).toEqual([
      ['a', 2],
      ['b', 1],
    ]);
  });
});

describe('groupItemsByShelf', () => {
  it('follows shelf order, sorts by title, skips empty shelves and collects the rest', () => {
    const groups = groupItemsByShelf(
      [
        { id: 's1', name: 'Fiction' },
        { id: 's2', name: 'Empty' },
        { id: 's3', name: 'Kids' },
      ],
      [
        { id: 'a', shelfId: 's3', title: 'Matilda' },
        { id: 'b', shelfId: 's1', title: 'Zorba' },
        { id: 'c', shelfId: 's1', title: 'Atonement' },
        { id: 'd', shelfId: 'gone', title: 'Lost' },
      ]
    );
    expect(groups.map((g) => [g.name, g.items.map((i) => i.id)])).toEqual([
      ['Fiction', ['c', 'b']],
      ['Kids', ['a']],
      [null, ['d']],
    ]);
  });
});

describe('review logic', () => {
  it('validates', () => {
    expect(validateReview(0, '')).toMatch(/star/);
    expect(validateReview(3.5, '')).toMatch(/star/);
    expect(validateReview(4, 'x'.repeat(2001))).toMatch(/2000/);
    expect(validateReview(5, '  great  ')).toBeNull();
    expect(isRating(5)).toBe(true);
  });

  it('builds the document fields', () => {
    expect(
      reviewFields({ workId: 'w', uid: 'u', authorName: '  Asha ', rating: 4, text: '   ' })
    ).toEqual({ workId: 'w', authorId: 'u', authorName: 'Asha', rating: 4, text: null });
    expect(
      reviewFields({ workId: 'w', uid: 'u', authorName: '', rating: 2, text: ' ok ' })
    ).toMatchObject({ authorName: 'Reader', text: 'ok' });
  });

  it('summarises ratings', () => {
    expect(ratingDistribution([{ rating: 5 }, { rating: 5 }, { rating: 1 }])).toEqual([
      1, 0, 0, 0, 2,
    ]);
    expect(starFills(3.6)).toEqual([1, 1, 1, 0.5, 0]);
    expect(starFills(4.8)).toEqual([1, 1, 1, 1, 1]);
    expect(starFills(0)).toEqual([0, 0, 0, 0, 0]);
  });
});

describe('people', () => {
  it('makes initials', () => {
    expect(initials('Asha Rao')).toBe('AR');
    expect(initials('kabir')).toBe('K');
    expect(initials('Meera  K  Iyer')).toBe('MI');
    expect(initials('')).toBe('?');
    expect(initials(null)).toBe('?');
    // QA B20: bracketed notes and titles are not initials.
    expect(initials('Nikhil (neighbour)')).toBe('N');
    expect(initials('Dr. Mehta')).toBe('M');
    expect(initials('Mrs. A. Iyer')).toBe('AI');
    // Trailing dots and commas are ignored when spotting titles.
    expect(initials('Asha Rao.,')).toBe('AR');
    expect(initials('Dr., Mehta')).toBe('M');
    expect(initials('Dr.. Mehta')).toBe('M');
    expect(initials('Mehta Dr.,')).toBe('M');
    expect(initials('.,')).toBe('?');
    expect(initials('A., B')).toBe('AB');
    expect(initials('Dr' + '.,'.repeat(10000) + ' Mehta')).toBe('M');
  });

  it('shortens names for labels without ending on a title or initial (QA B2)', () => {
    expect(shortName('Ravi Menon')).toBe('Ravi');
    expect(shortName('  Asha   Rao ')).toBe('Asha');
    expect(shortName('Dr. Mehta')).toBe('Dr. Mehta');
    expect(shortName('Dr Mehta')).toBe('Dr Mehta');
    expect(shortName('Mrs. A. Iyer')).toBe('Mrs. A. Iyer');
    expect(shortName('A. Iyer')).toBe('A. Iyer');
    expect(shortName('Uncle Raj')).toBe('Uncle Raj');
    expect(shortName('Kabir')).toBe('Kabir');
    expect(shortName('Dr.')).toBe('Dr.');
    expect(shortName('Nikhil (neighbour)')).toBe('Nikhil');
    expect(shortName('')).toBe('');
    expect(shortName(null)).toBe('');
    // A number shown instead of a name stays whole.
    expect(shortName('+91 90000 00002')).toBe('+91 90000 00002');
    // Titles and initials followed by dots and commas.
    expect(shortName('Dr., Mehta', [])).toBe('Dr., Mehta');
    expect(shortName('A., Iyer', [])).toBe('A., Iyer');
    expect(shortName('Asha., Rao', [])).toBe('Asha.,');
    expect(shortName('Uncle., Raj', [])).toBe('Uncle., Raj');
    expect(shortName('..., Raj', [])).toBe('Raj');
  });

  it('joins names', () => {
    expect(joinNames([])).toBe('');
    expect(joinNames(['Asha'])).toBe('Asha');
    expect(joinNames(['Asha', 'Ravi'])).toBe('Asha and Ravi');
    expect(joinNames(['Asha', 'Ravi', 'Meera'])).toBe('Asha, Ravi and Meera');
    expect(joinNames(['Asha', 'Ravi', 'Meera', 'Kabir'])).toBe('Asha, Ravi and 2 others');
    expect(capitalize('back today')).toBe('Back today');
  });
});

describe('wishlistAvailability', () => {
  const names: Record<string, string> = { r: 'Ravi', m: 'Meera' };
  const nameOf = (id: string) => names[id] ?? 'Someone';
  const summary = (over: Partial<CopySummary>): CopySummary => ({
    othersCount: 0,
    availableCount: 0,
    mineCount: 0,
    bestStatus: null,
    ownerIds: [],
    availableOwnerIds: [],
    ...over,
  });
  const now = new Date(2026, 10, 21);

  it('prefers available copies', () => {
    const a = wishlistAvailability(
      summary({
        othersCount: 2,
        availableCount: 1,
        ownerIds: ['r', 'm'],
        availableOwnerIds: ['r'],
        bestStatus: { kind: 'available' },
      }),
      nameOf,
      now
    );
    expect(a).toEqual({ tone: 'available', text: 'Available from Ravi', rank: 0 });
  });

  it('describes lent copies with the return date', () => {
    const a = wishlistAvailability(
      summary({
        othersCount: 1,
        ownerIds: ['m'],
        bestStatus: { kind: 'lent', dueDate: new Date(2026, 11, 12) },
      }),
      nameOf,
      now
    );
    expect(a.text).toBe('Meera has it · lent out, back 12 Dec');
    expect(a.tone).toBe('lent');
  });

  it('falls back to mine / nobody', () => {
    expect(wishlistAvailability(summary({ mineCount: 1 }), nameOf, now).tone).toBe('mine');
    expect(wishlistAvailability(summary({}), nameOf, now)).toMatchObject({ tone: 'none', rank: 3 });
  });
});

describe('wishlistAvailability: a copy I am borrowing', () => {
  it('reads "With you" rather than "lent out"', () => {
    const due = new Date(2026, 11, 1);
    const a = wishlistAvailability(
      {
        othersCount: 2,
        availableCount: 0,
        mineCount: 0,
        bestStatus: { kind: 'lent', dueDate: due, withMe: true },
        ownerIds: ['r', 'm'],
        availableOwnerIds: [],
      },
      (id) => ({ r: 'Ravi', m: 'Meera' })[id] ?? 'Someone',
      new Date(2026, 10, 21)
    );
    expect(a).toEqual({ tone: 'lent', text: 'With you · borrowed from Ravi', rank: 1 });
  });
});
