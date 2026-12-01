import {
  ALL,
  BROWSE_LIST_TITLES,
  browseCountLine,
  filterBrowseItems,
  filterPopular,
  ownerOptions,
  parseBrowseList,
  popularOptions,
} from '@/features/discover/browse-list';

const NAMES: Record<string, string> = {
  asha: 'Asha Rao',
  kabir: 'Kabir Shah',
  meera: 'Meera Iyer',
};
const nameOf = (uid: string) => NAMES[uid] ?? 'Someone';

const book = (id: string, ownerId: string, title: string, authors = ['Author']) => ({
  id,
  ownerId,
  title,
  authors,
});

const items = [
  book('1', 'asha', 'Atomic Habits', ['James Clear']),
  book('2', 'kabir', 'Piranesi', ['Susanna Clarke']),
  book('3', 'asha', 'Sapiens', ['Yuval Noah Harari']),
  book('4', 'meera', 'Project Hail Mary', ['Andy Weir']),
  book('5', 'asha', 'The Hobbit', ['J. R. R. Tolkien']),
];

describe('parseBrowseList', () => {
  it('accepts the three lists and nothing else', () => {
    expect(parseBrowseList('available')).toBe('available');
    expect(parseBrowseList('new')).toBe('new');
    expect(parseBrowseList('popular')).toBe('popular');
    expect(parseBrowseList(['new', 'x'])).toBe('new');
    expect(parseBrowseList('Popular')).toBeNull();
    expect(parseBrowseList('mine')).toBeNull();
    expect(parseBrowseList(undefined)).toBeNull();
    expect(parseBrowseList(3)).toBeNull();
  });

  it('titles match the Browse sections', () => {
    expect(BROWSE_LIST_TITLES).toEqual({
      available: 'Available now',
      new: 'New this week',
      popular: 'Popular in your circle',
    });
  });
});

describe('browseCountLine', () => {
  it('says what the list is, singular and plural', () => {
    expect(browseCountLine('available', 1)).toBe('1 book you can ask for now');
    expect(browseCountLine('available', 12)).toBe('12 books you can ask for now');
    expect(browseCountLine('new', 3)).toBe('3 books added in the last 7 days');
    expect(browseCountLine('popular', 4)).toBe('4 books several friends own that you don’t');
  });
});

describe('ownerOptions', () => {
  it('All, then one chip per friend, most books first, short names', () => {
    expect(ownerOptions(items, nameOf)).toEqual([
      { key: ALL, label: 'All', count: 5 },
      { key: 'asha', label: 'Asha', count: 3 },
      { key: 'kabir', label: 'Kabir', count: 1 },
      { key: 'meera', label: 'Meera', count: 1 },
    ]);
  });

  it('no chips when only one friend is on the list', () => {
    expect(
      ownerOptions(
        items.filter((i) => i.ownerId === 'asha'),
        nameOf
      )
    ).toEqual([]);
    expect(ownerOptions([], nameOf)).toEqual([]);
  });
});

describe('filterBrowseItems', () => {
  it('returns everything for All and an empty query', () => {
    expect(filterBrowseItems(items, { query: '', owner: ALL, nameOf })).toEqual(items);
  });

  it('narrows to one owner', () => {
    expect(filterBrowseItems(items, { query: '', owner: 'asha', nameOf }).map((i) => i.id)).toEqual(
      ['1', '3', '5']
    );
  });

  it('treats an owner no longer on the list as All', () => {
    expect(filterBrowseItems(items, { query: '', owner: 'ravi', nameOf })).toHaveLength(5);
  });

  it('searches title, author and the owner’s name', () => {
    expect(
      filterBrowseItems(items, { query: 'piran', owner: ALL, nameOf }).map((i) => i.id)
    ).toEqual(['2']);
    expect(
      filterBrowseItems(items, { query: 'weir', owner: ALL, nameOf }).map((i) => i.id)
    ).toEqual(['4']);
    expect(
      filterBrowseItems(items, { query: 'meera', owner: ALL, nameOf }).map((i) => i.id)
    ).toEqual(['4']);
  });

  it('combines the owner chip and the query', () => {
    expect(filterBrowseItems(items, { query: 'hobbit', owner: 'kabir', nameOf })).toEqual([]);
    expect(
      filterBrowseItems(items, { query: 'hobbit', owner: 'asha', nameOf }).map((i) => i.id)
    ).toEqual(['5']);
  });
});

describe('Popular filters', () => {
  const entries = [
    {
      title: 'Atomic Habits',
      authors: ['James Clear'],
      availableCount: 1,
      copies: [{ ownerId: 'asha' }, { ownerId: 'kabir' }],
    },
    {
      title: 'Sapiens',
      authors: ['Yuval Noah Harari'],
      availableCount: 0,
      copies: [{ ownerId: 'asha' }, { ownerId: 'meera' }, { ownerId: 'meera' }],
    },
    {
      title: 'Dune',
      authors: ['Frank Herbert'],
      availableCount: 2,
      copies: [{ ownerId: 'kabir' }, { ownerId: 'meera' }],
    },
  ];

  it('chips are All and Available now, with counts', () => {
    expect(popularOptions(entries)).toEqual([
      { key: ALL, label: 'All', count: 3 },
      { key: 'available', label: 'Available now', count: 2 },
    ]);
  });

  it('Available now keeps books a friend can lend now', () => {
    expect(
      filterPopular(entries, { query: '', filter: 'available', nameOf }).map((e) => e.title)
    ).toEqual(['Atomic Habits', 'Dune']);
  });

  it('searches title, author and any friend who owns it', () => {
    expect(
      filterPopular(entries, { query: 'meera', filter: ALL, nameOf }).map((e) => e.title)
    ).toEqual(['Sapiens', 'Dune']);
    expect(
      filterPopular(entries, { query: 'meera', filter: 'available', nameOf }).map((e) => e.title)
    ).toEqual(['Dune']);
    expect(
      filterPopular(entries, { query: 'herbert', filter: ALL, nameOf }).map((e) => e.title)
    ).toEqual(['Dune']);
  });
});
