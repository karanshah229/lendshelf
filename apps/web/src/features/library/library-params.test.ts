import { isSummary, libraryHref, readLibraryParams, writeLibraryParams } from './library-params';

describe('library params', () => {
  it('reads defaults from an empty URL', () => {
    expect(readLibraryParams(new URLSearchParams())).toEqual({
      shelfId: 'all',
      filter: 'all',
      query: '',
      view: 'grid',
    });
  });

  it('reads every setting and ignores unknown filters', () => {
    expect(readLibraryParams(new URLSearchParams('shelf=s1&filter=lent&q=dune&view=list'))).toEqual(
      { shelfId: 's1', filter: 'lent', query: 'dune', view: 'list' }
    );
    expect(readLibraryParams(new URLSearchParams('filter=nope&view=tiles'))).toMatchObject({
      filter: 'all',
      view: 'grid',
    });
  });

  it('writes only what differs from the defaults', () => {
    expect(
      writeLibraryParams({ shelfId: 'all', filter: 'all', query: '', view: 'grid' }).toString()
    ).toBe('');
    expect(
      writeLibraryParams({ shelfId: 's1', filter: 'hidden', query: 'a b', view: 'list' }).toString()
    ).toBe('shelf=s1&filter=hidden&q=a+b&view=list');
  });

  it('builds My books links', () => {
    expect(libraryHref()).toBe('/my-books');
    expect(libraryHref({ shelfId: 'kids room' })).toBe('/my-books?shelf=kids+room');
  });

  it('is a summary only with no collection, filter or search', () => {
    expect(isSummary({ shelfId: 'all', filter: 'all', query: '  ' })).toBe(true);
    expect(isSummary({ shelfId: 's1', filter: 'all', query: '' })).toBe(false);
    expect(isSummary({ shelfId: 'all', filter: 'lent', query: '' })).toBe(false);
    expect(isSummary({ shelfId: 'all', filter: 'all', query: 'x' })).toBe(false);
  });
});
