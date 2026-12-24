import {
  findIsbn,
  parseSharedBook,
  readShareParams,
  withoutShareParams,
  type SharedInput,
} from './shared-book';

const parse = (input: SharedInput) => parseSharedBook(input);

describe('findIsbn', () => {
  it.each([
    ['9780141439518', '9780141439518'],
    ['978-0-14-143951-8', '9780141439518'],
    ['978 0 14 143951 8', '9780141439518'],
    ['ISBN: 978‑0‑14‑143951‑8.', '9780141439518'],
    ['ISBN-13: 9780141439518', '9780141439518'],
    ['ISBN9780141439518', '9780141439518'],
    ['0-8044-2957-X', '9780804429573'],
    ['isbn 080442957x', '9780804429573'],
    ['0141439513', '9780141439518'],
    ['Page 12 978-0-14-143951-8', '9780141439518'],
  ])('finds the ISBN in %j', (text, isbn) => {
    expect(findIsbn(text)).toBe(isbn);
  });

  it.each([
    ['9780141439519'], // wrong check digit
    ['0-8044-2957-1'],
    ['97801414395180'], // 14 digits: not an ISBN
    ['9780141439518abc'],
    ['call 1234567890'],
    [''],
    ['no numbers here'],
  ])('ignores %j', (text) => {
    expect(findIsbn(text)).toBeNull();
  });

  it('skips ISBN-10s when asked (links)', () => {
    expect(findIsbn('0141439513', false)).toBeNull();
    expect(findIsbn('9780141439518', false)).toBe('9780141439518');
  });
});

describe('parseSharedBook', () => {
  it('reads an ISBN-13 with hyphens from the text', () => {
    expect(parse({ text: 'Lend me this? ISBN 978-0-14-143951-8' })).toEqual({
      kind: 'isbn',
      isbn: '9780141439518',
    });
  });

  it('reads an ISBN-10 ending in X and returns it as ISBN-13', () => {
    expect(parse({ text: '0-8044-2957-X' })).toEqual({ kind: 'isbn', isbn: '9780804429573' });
  });

  it('ignores an ISBN with a bad check digit and searches the words instead', () => {
    expect(parse({ text: 'Dune 978-0-441-01359-4' })).toEqual({
      kind: 'search',
      query: 'Dune 978-0-441-01359-4',
    });
  });

  it('reads Open Library ISBN links', () => {
    expect(parse({ url: 'https://openlibrary.org/isbn/0441013597' })).toEqual({
      kind: 'isbn',
      isbn: '9780441013593',
    });
    expect(parse({ url: 'https://www.openlibrary.org/isbn/978-0-441-01359-3' })).toEqual({
      kind: 'isbn',
      isbn: '9780441013593',
    });
  });

  it('reads Open Library work links', () => {
    expect(parse({ url: 'https://openlibrary.org/works/OL45804W/Fantastic_Mr_Fox' })).toEqual({
      kind: 'olWork',
      workKey: 'OL45804W',
    });
  });

  it('searches for an Open Library edition, by title or else by its key', () => {
    const url = 'https://openlibrary.org/books/OL7353617M/Fantastic_Mr._Fox';
    expect(parse({ url, title: 'Fantastic Mr. Fox | Open Library' })).toEqual({
      kind: 'search',
      query: 'Fantastic Mr. Fox',
    });
    expect(parse({ url })).toEqual({ kind: 'search', query: 'OL7353617M' });
  });

  it('reads Google Books links', () => {
    expect(parse({ url: 'https://books.google.com/books?id=B1hSG45JCX4C&hl=en' })).toEqual({
      kind: 'gbVolume',
      volumeId: 'B1hSG45JCX4C',
    });
    expect(parse({ url: 'https://books.google.co.in/books?id=B1hSG45JCX4C' })).toEqual({
      kind: 'gbVolume',
      volumeId: 'B1hSG45JCX4C',
    });
    expect(parse({ url: 'https://www.google.com/books/edition/_/B1hSG45JCX4C?gbpv=0' })).toEqual({
      kind: 'gbVolume',
      volumeId: 'B1hSG45JCX4C',
    });
    expect(parse({ url: 'https://www.google.com/search?q=dune' })).toEqual({ kind: 'none' });
    expect(parse({ url: 'https://books.google.com/books/edition/Dune/B1hSG45JCX4C' })).toEqual({
      kind: 'gbVolume',
      volumeId: 'B1hSG45JCX4C',
    });
    expect(parse({ url: 'https://books.google.com/books/edition/_/B1hSG45JCX4C' })).toEqual({
      kind: 'gbVolume',
      volumeId: 'B1hSG45JCX4C',
    });
  });

  it('reads an ISBN-10 ASIN from Amazon links, only with a valid check digit', () => {
    expect(
      parse({ url: 'https://www.amazon.com/Dune-Frank-Herbert/dp/0441013597/ref=sr_1_1' })
    ).toEqual({
      kind: 'isbn',
      isbn: '9780441013593',
    });
    expect(parse({ url: 'https://www.amazon.in/gp/product/0441013597' })).toEqual({
      kind: 'isbn',
      isbn: '9780441013593',
    });
    expect(parse({ url: 'https://amazon.co.uk/dp/080442957x' })).toEqual({
      kind: 'isbn',
      isbn: '9780804429573',
    });
    // A Kindle ASIN, or a bad check digit: not an ISBN.
    expect(parse({ url: 'https://www.amazon.com/dp/B00B7NPRY8', title: 'Dune eBook' })).toEqual({
      kind: 'search',
      query: 'Dune eBook',
    });
    expect(parse({ url: 'https://www.amazon.com/dp/0441013598' })).toEqual({ kind: 'none' });
  });

  it('finds the ISBN in an Amazon page title', () => {
    expect(
      parse({
        title: 'Dune: Frank Herbert: 9780441013593: Amazon.com: Books',
        url: 'https://www.amazon.com/dp/B00B7NPRY8',
      })
    ).toEqual({ kind: 'isbn', isbn: '9780441013593' });
  });

  it('reads an isbn= query parameter and ISBN-13s anywhere in a link', () => {
    expect(parse({ url: 'https://example.com/book?isbn=0441013597' })).toEqual({
      kind: 'isbn',
      isbn: '9780441013593',
    });
    expect(parse({ url: 'https://shop.example/p/dune-9780441013593' })).toEqual({
      kind: 'isbn',
      isbn: '9780441013593',
    });
    // A 10-digit number in a link is too often something else.
    expect(parse({ url: 'https://example.com/post/0441013597' })).toEqual({ kind: 'none' });
  });

  it('finds links inside the text (Android puts them there)', () => {
    expect(
      parse({ text: 'Check this out https://openlibrary.org/works/OL45804W/Fantastic_Mr_Fox.' })
    ).toEqual({ kind: 'olWork', workKey: 'OL45804W' });
  });

  it('prefers an ISBN over a record link', () => {
    expect(
      parse({
        url: 'https://openlibrary.org/works/OL45804W',
        text: 'ISBN 978-0-14-143951-8',
      })
    ).toEqual({ kind: 'isbn', isbn: '9780141439518' });
  });

  it('searches the shared title, or the text without its links', () => {
    expect(parse({ title: '  The   Hobbit ', url: 'https://example.com/hobbit' })).toEqual({
      kind: 'search',
      query: 'The Hobbit',
    });
    expect(parse({ text: 'Have you read Piranesi? https://example.com/x' })).toEqual({
      kind: 'search',
      query: 'Have you read Piranesi?',
    });
    expect(parse({ title: 'Dune - Google Books' })).toEqual({ kind: 'search', query: 'Dune' });
  });

  it('caps a long query', () => {
    const result = parse({ text: 'word '.repeat(100) });
    expect(result.kind).toBe('search');
    expect(result.kind === 'search' && result.query.length).toBeLessThanOrEqual(120);
  });

  it('returns none for nothing usable', () => {
    expect(parse({})).toEqual({ kind: 'none' });
    expect(parse({ title: '', text: '  ', url: '' })).toEqual({ kind: 'none' });
    expect(parse({ url: 'not a url' })).toEqual({ kind: 'none' });
    expect(parse({ url: 'https://example.com/' })).toEqual({ kind: 'none' });
    expect(parse({ url: 'https://openlibrary.org/works/OLxyzW' })).toEqual({ kind: 'none' });
  });
});

describe('share params', () => {
  it('reads them only when one is present', () => {
    expect(readShareParams(new URLSearchParams('mode=scan'))).toBeNull();
    expect(readShareParams(new URLSearchParams('text=Dune'))).toEqual({
      title: null,
      text: 'Dune',
      url: null,
    });
  });

  it('strips them and keeps the rest', () => {
    const params = new URLSearchParams('title=a&text=b&url=c&shelfId=s1');
    expect(withoutShareParams(params).toString()).toBe('shelfId=s1');
    expect(params.toString()).toBe('title=a&text=b&url=c&shelfId=s1');
  });
});
