import { manualCandidate, validateManual } from './manual-form';

vi.mock('@lendshelf/core/firebase', () => ({}));

describe('validateManual', () => {
  it('needs a title', () => {
    expect(validateManual({ title: '   ', isbn: '' })).toEqual({
      title: 'Enter the book’s title.',
    });
  });

  it('refuses a very long title', () => {
    expect(validateManual({ title: 'x'.repeat(301), isbn: '' }).title).toBe(
      'That title is too long.'
    );
  });

  it('accepts an empty or valid ISBN and refuses a bad one', () => {
    expect(validateManual({ title: 'Emma', isbn: '' })).toEqual({});
    expect(validateManual({ title: 'Emma', isbn: '978-0-14-143958-7' })).toEqual({});
    expect(validateManual({ title: 'Emma', isbn: '12345' })).toEqual({
      isbn: 'That isn’t a valid ISBN. Leave it empty if unsure.',
    });
  });
});

describe('manualCandidate', () => {
  it('cleans the fields into a new hand-entered book', () => {
    expect(
      manualCandidate({
        title: '  The   Guide ',
        authors: 'R. K. Narayan, , r. k. narayan',
        isbn: '0-14-143951-3',
        photo: { uri: 'data:image/png;base64,AAA', mimeType: 'image/png' },
        language: 'en',
        now: 1,
      })
    ).toEqual({
      key: 'manual-1',
      workId: null,
      title: 'The Guide',
      authors: ['R. K. Narayan'],
      coverUrl: 'data:image/png;base64,AAA',
      isCustom: true,
      isbn: '9780141439518',
      language: 'en',
      newWork: { localCoverUri: 'data:image/png;base64,AAA', coverMimeType: 'image/png' },
    });
  });

  it('leaves the ISBN and cover empty when none were given', () => {
    const c = manualCandidate({
      title: 'Emma',
      authors: '',
      isbn: ' ',
      photo: null,
      language: null,
    });
    expect(c.isbn).toBeNull();
    expect(c.coverUrl).toBeNull();
    expect(c.newWork).toEqual({ localCoverUri: null, coverMimeType: null });
  });
});
