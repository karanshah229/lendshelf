import { compareCodeUnits, isWhitespace, nextIndexFinder, trimChars, trimEndChars } from '../text';

describe('compareCodeUnits', () => {
  it('sorts in the same order as .sort() with no compare function', () => {
    const ids = ['b', 'B', 'a', '_', 'é', '10', '9', '', 'ab', '\u{1F600}', 'Z'];
    expect([...ids].sort(compareCodeUnits)).toEqual([...ids].sort());
    expect([...ids].sort(compareCodeUnits)).toEqual([
      '',
      '10',
      '9',
      'B',
      'Z',
      '_',
      'a',
      'ab',
      'b',
      'é',
      '\u{1F600}',
    ]);
    expect(compareCodeUnits('a', 'a')).toBe(0);
  });
});

describe('isWhitespace', () => {
  it('matches what \\s matches', () => {
    for (const ch of [' ', '\t', '\n', '\r', '\u00a0', '\u2028', '\u3000', '\ufeff']) {
      expect(isWhitespace(ch)).toBe(true);
    }
    for (const ch of ['a', '-', '', undefined, '\u200b']) expect(isWhitespace(ch)).toBe(false);
  });
});

describe('trimEndChars / trimChars', () => {
  it('drops the given characters from the end, or from both ends', () => {
    expect(trimEndChars('Dr.,', '.,')).toBe('Dr');
    expect(trimEndChars('.,A.,', '.,')).toBe('.,A');
    expect(trimEndChars('.,.,', '.,')).toBe('');
    expect(trimEndChars('', '.,')).toBe('');
    expect(trimEndChars('A', '.,')).toBe('A');
    expect(trimChars('//a/b//', '/')).toBe('a/b');
    expect(trimChars('////', '/')).toBe('');
    expect(trimChars('', '/')).toBe('');
    expect(trimChars('a', '/')).toBe('a');
  });

  it('handles long runs', () => {
    expect(trimEndChars('A' + '.,'.repeat(20000), '.,')).toBe('A');
    expect(trimEndChars('.'.repeat(20000) + 'A', '.,')).toBe('.'.repeat(20000) + 'A');
    expect(trimChars('/'.repeat(20000) + 'a' + '/'.repeat(20000), '/')).toBe('a');
  });
});

describe('nextIndexFinder', () => {
  it('finds the next character at or after a growing position', () => {
    const next = nextIndexFinder('a]b]c', ']');
    expect([0, 1, 2, 3, 4, 5].map(next)).toEqual([1, 1, 3, 3, -1, -1]);
    expect(nextIndexFinder('abc', ']')(0)).toBe(-1);
    expect(nextIndexFinder('', ']')(0)).toBe(-1);
  });

  it('gives the right answer when asked for an earlier position again', () => {
    const next = nextIndexFinder(']a]', ']');
    expect(next(1)).toBe(2);
    expect(next(0)).toBe(0);
  });
});
