import * as fs from 'fs';
import * as path from 'path';

import { THEME } from '@/lib/theme';

// WCAG 2.1 AA audit (29 Nov 2026): light-theme red, muted text, field outlines and placeholders
// were below the contrast minimums. These checks read the real theme so a colour change that
// drops below them fails here.

type Vars = Record<string, string>;

function themeVars(block: 'light' | 'dark'): Vars {
  const css = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'global.css'), 'utf8');
  const start = css.indexOf(block === 'light' ? ':root {' : '.dark:root {');
  const body = css.slice(start, css.indexOf('}', start));
  const vars: Vars = {};
  for (const m of body.matchAll(/--([\w-]+):\s*([^;]+);/g)) vars[m[1]!] = m[2]!.trim();
  return vars;
}

/** "0 72% 42%" or "hsl(0 72% 42%)" → [r, g, b] in 0..1. */
function hslToRgb(value: string): [number, number, number] {
  const [h, s, l] = value
    .replace(/hsl\(|\)/g, '')
    .split(/\s+/)
    .map((p) => parseFloat(p));
  const sat = s! / 100;
  const lig = l! / 100;
  const k = (n: number) => (n + h! / 30) % 12;
  const a = sat * Math.min(lig, 1 - lig);
  const f = (n: number) => lig - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
}

function luminance([r, g, b]: [number, number, number]): number {
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(hslToRgb(a)), luminance(hslToRgb(b))].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

const WHITE = '0 0% 100%';

describe.each(['light', 'dark'] as const)('%s theme contrast (WCAG 1.4.3, 1.4.11)', (mode) => {
  const v = themeVars(mode);

  it('body and muted text reach 4.5:1 on the background and on muted surfaces', () => {
    expect(ratio(v.foreground!, v.background!)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(v['muted-foreground']!, v.background!)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(v['muted-foreground']!, v.muted!)).toBeGreaterThanOrEqual(4.5);
  });

  it('field outlines reach 3:1 against the background', () => {
    expect(ratio(v.input!, v.background!)).toBeGreaterThanOrEqual(3);
  });

  it('error text reaches 4.5:1 on the background', () => {
    expect(ratio(v.destructive!, v.background!)).toBeGreaterThanOrEqual(4.5);
  });
});

it('white text on the light red (buttons, badges, the tab badge) reaches 4.5:1', () => {
  expect(ratio(WHITE, themeVars('light').destructive!)).toBeGreaterThanOrEqual(4.5);
});

it('the native theme matches global.css for the colours checked here', () => {
  for (const mode of ['light', 'dark'] as const) {
    const v = themeVars(mode);
    const t = THEME[mode];
    expect(t.mutedForeground).toBe(`hsl(${v['muted-foreground']!.split('/*')[0]!.trim()})`);
    expect(t.destructive).toBe(`hsl(${v.destructive!.split('/*')[0]!.trim()})`);
    expect(t.input).toBe(`hsl(${v.input!.split('/*')[0]!.trim()})`);
  }
});
