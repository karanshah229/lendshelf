import {
  fillFromCover,
  listFields,
  photoBase64,
  readableMimeType,
} from '@/features/add/cover-read';
import type { CoverText } from '@/lib/api';

const read: CoverText = {
  title: 'गोदान',
  authors: ['प्रेमचंद'],
  isbn: '9789352139071',
  language: 'hi',
};

describe('cover reading helpers', () => {
  it('photoBase64 takes base64 as given or out of a data: URL', () => {
    expect(photoBase64({ base64: 'abc=', uri: 'file:///x.jpg' })).toBe('abc=');
    expect(photoBase64({ base64: 'data:image/png;base64,xyz', uri: 'blob:x' })).toBe('xyz');
    expect(photoBase64({ uri: 'data:image/jpeg;base64,qrs' })).toBe('qrs');
    expect(photoBase64({ base64: null, uri: 'file:///x.jpg' })).toBeNull();
  });

  it('readableMimeType accepts jpeg, png and webp only', () => {
    expect(readableMimeType('image/jpeg')).toBe('image/jpeg');
    expect(readableMimeType('image/webp')).toBe('image/webp');
    expect(readableMimeType('image/heic')).toBeNull();
    expect(readableMimeType(null)).toBeNull();
  });

  it('fillFromCover fills only empty fields and says which', () => {
    expect(fillFromCover({ title: '', authors: '', isbn: '' }, read)).toEqual({
      fields: { title: 'गोदान', authors: 'प्रेमचंद', isbn: '978 9352 139071' },
      filled: ['title', 'author', 'ISBN'],
    });
    expect(
      fillFromCover({ title: 'Godaan', authors: '', isbn: ' ' }, { ...read, isbn: null })
    ).toEqual({
      fields: { title: 'Godaan', authors: 'प्रेमचंद', isbn: ' ' },
      filled: ['author'],
    });
    expect(fillFromCover({ title: 'A', authors: 'B', isbn: 'C' }, read).filled).toEqual([]);
  });

  it('listFields reads naturally', () => {
    expect(listFields(['title'])).toBe('title');
    expect(listFields(['title', 'author'])).toBe('title and author');
    expect(listFields(['title', 'author', 'ISBN'])).toBe('title, author and ISBN');
  });
});
