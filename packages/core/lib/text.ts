/**
 * Small string helpers that run in linear time, used in place of regular expressions that
 * can backtrack (SonarQube S8786) and of `.sort()` without a compare function (S2871).
 */

/**
 * Sort compare in UTF-16 code-unit order: the order `.sort()` uses with no compare function.
 * For ids and keys that need a stable machine order, not for names people read.
 */
export function compareCodeUnits(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/** True for one character that `\s` matches (the same set `String.prototype.trim` removes). */
export function isWhitespace(ch: string | undefined): boolean {
  return !!ch && ch.trim() === '';
}

/** `value` without any of `chars` at its end: `trimEndChars('A.,', '.,')` → "A". */
export function trimEndChars(value: string, chars: string): string {
  let end = value.length;
  while (end > 0 && chars.includes(value[end - 1]!)) end--;
  return value.slice(0, end);
}

/** `value` without any of `chars` at either end: `trimChars('//a/b/', '/')` → "a/b". */
export function trimChars(value: string, chars: string): string {
  let start = 0;
  while (start < value.length && chars.includes(value[start]!)) start++;
  return trimEndChars(value.slice(start), chars);
}

/**
 * Finds the next `ch` at or after a position, for callers whose positions only grow: each
 * part of `text` is searched once, so a whole scan stays linear.
 */
export function nextIndexFinder(text: string, ch: string): (from: number) => number {
  let searchedFrom = Number.POSITIVE_INFINITY;
  let found = -1;
  return (from) => {
    if (from < searchedFrom || (found !== -1 && from > found)) {
      found = text.indexOf(ch, from);
      searchedFrom = from;
    }
    return found;
  };
}
