import { isWhitespace, nextIndexFinder } from '../../lib/text';

/**
 * Open Library descriptions often carry Markdown links, source notes and an
 * "Also contained in" footer separated by a dashed rule. Keep just the prose.
 *
 * The steps below scan the text once each instead of using regular expressions that can
 * backtrack on long input (SonarQube S8786); each comment names the pattern it replaces.
 */
export function cleanDescription(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let text = raw.replace(/\r\n?/g, '\n');
  // Cut at a horizontal rule ("----------") and everything after it.
  text = beforeRule(text);
  // ([source][1]) / ([source](https://…)) notes
  text = text.replace(/\(\s*\[source\]\s*(\[[^\]]*\]|\([^)]*\))\s*\)/gi, '');
  // [text](url) and [text][1] → text
  text = unwrapLinks(text, '(', ')');
  text = unwrapLinks(text, '[', ']');
  // reference definitions: "[1]: https://…"
  text = withoutReferenceDefinitions(text);
  text = text
    // bold/italic markers
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    // space left before punctuation by removed notes
    .replace(/[ \t]+/g, (run: string, at: number, all: string) => {
      const next = all[at + run.length];
      return next && '.,;:!?'.includes(next) ? '' : run;
    })
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return text || null;
}

/** Characters where `.` stops and a multiline `^` / `$` match. */
function isLineBreak(ch: string | undefined): boolean {
  return ch === '\n' || ch === '\r' || ch === '\u2028' || ch === '\u2029';
}

/** The first index at or after `from` that isn't whitespace (`text.length` at the end). */
function skipSpace(text: string, from: number): number {
  let i = from;
  while (isWhitespace(text[i])) i++;
  return i;
}

/**
 * `text` before a line of three or more dashes, as `text.split(/\n\s*-{3,}\s*(\n|$)/)[0]`:
 * the cut is at the first line break that only whitespace separates from the dashes, and the
 * dashes must be followed by whitespace containing a line break, or by the end of the text.
 */
function beforeRule(text: string): string {
  let lineBreak = text.indexOf('\n');
  while (lineBreak !== -1) {
    const dashes = skipSpace(text, lineBreak + 1);
    let afterDashes = dashes;
    while (text[afterDashes] === '-') afterDashes++;
    if (afterDashes - dashes >= 3) {
      let rest = afterDashes;
      let sawNewline = false;
      while (isWhitespace(text[rest])) {
        if (text[rest] === '\n') sawNewline = true;
        rest++;
      }
      if (sawNewline || rest === text.length) return text.slice(0, lineBreak);
    }
    // Line breaks before `dashes` lead to the same dashes, so they can't match either.
    lineBreak = text.indexOf('\n', dashes);
  }
  return text;
}

/**
 * `[label](target)` (with "(" and ")") or `[label][ref]` (with "[" and "]") → label, left to
 * right, as `/\[([^\]]+)\]\((?:[^)]+)\)/g` and `/\[([^\]]+)\]\[[^\]]*\]/g` replaced them with
 * "$1". The label runs to the next "]" and isn't empty; the target runs to the next `close`
 * and isn't empty for "(…)".
 */
function unwrapLinks(text: string, open: '(' | '[', close: ')' | ']'): string {
  const minTarget = open === '(' ? 1 : 0;
  const labelEnd = nextIndexFinder(text, ']');
  const targetEnd = nextIndexFinder(text, close);
  let out = '';
  let copied = 0;
  let start = text.indexOf('[');
  while (start !== -1) {
    const end = labelEnd(start + 1);
    if (end === -1) break;
    const target = end + 2;
    const targetClose = end > start + 1 && text[end + 1] === open ? targetEnd(target) : -1;
    if (targetClose >= target + minTarget) {
      out += text.slice(copied, start) + text.slice(start + 1, end);
      copied = targetClose + 1;
      start = text.indexOf('[', copied);
    } else {
      start = text.indexOf('[', start + 1);
    }
  }
  return out + text.slice(copied);
}

/**
 * Drops Markdown reference definitions ("[1]: https://…") as `/^\s*\[[^\]]+\]:\s*\S+.*$/gm`
 * did: from a line start, over any whitespace (blank lines before it included), "[label]:",
 * more whitespace, then the rest of the line where the target starts.
 */
function withoutReferenceDefinitions(text: string): string {
  const definitionAt = referenceDefinitionFinder(text);
  let out = '';
  let copied = 0;
  let lineStart: number | null = 0;
  while (lineStart !== null && lineStart < text.length) {
    const { bracket, end } = definitionAt(lineStart);
    if (end === -1) {
      // Line starts before `bracket` reach the same "[" and can't match either.
      lineStart = nextLineStart(text, bracket);
    } else {
      out += text.slice(copied, lineStart);
      copied = end;
      lineStart = nextLineStart(text, end);
    }
  }
  return out + text.slice(copied);
}

/**
 * For a line start (asked in growing order): where its "[" would be, after any whitespace, and
 * where a reference definition starting there ends (-1 when there's none).
 */
function referenceDefinitionFinder(
  text: string
): (lineStart: number) => { bracket: number; end: number } {
  const labelEnd = nextIndexFinder(text, ']');
  // Several line starts can share one "]:" — skip the whitespace after it once.
  let cachedClose = -1;
  let cachedTarget = -1;
  const targetStart = (close: number) => {
    if (close !== cachedClose) {
      cachedClose = close;
      cachedTarget = skipSpace(text, close + 2);
    }
    return cachedTarget;
  };
  return (lineStart) => {
    const bracket = skipSpace(text, lineStart);
    if (text[bracket] !== '[') return { bracket, end: -1 };
    const close = labelEnd(bracket + 1);
    if (close <= bracket + 1 || text[close + 1] !== ':') return { bracket, end: -1 };
    const target = targetStart(close);
    if (target >= text.length) return { bracket, end: -1 };
    return { bracket, end: lineEnd(text, target) };
  };
}

/** The index of the first line break at or after `from`, or `text.length`. */
function lineEnd(text: string, from: number): number {
  let i = from;
  while (i < text.length && !isLineBreak(text[i])) i++;
  return i;
}

/** The start of the line after the first line break at or after `from`, or null. */
function nextLineStart(text: string, from: number): number | null {
  for (let i = from; i < text.length; i++) if (isLineBreak(text[i])) return i + 1;
  return null;
}
