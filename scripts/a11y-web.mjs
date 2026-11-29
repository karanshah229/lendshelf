#!/usr/bin/env node
/**
 * axe-core (WCAG 2.1 A and AA rules) on the web build, signed in as a dev test user.
 *
 *   npm run dev:web            in one terminal (http://localhost:8081)
 *   npm run a11y:web           in another
 *   npm run a11y:web -- --url http://localhost:8082 --user 2
 *
 * Uses the Chrome installed on this computer (Playwright's `chrome` channel; nothing is
 * downloaded). Scans the sign-in screens, every tab, the main secondary screens, the first book,
 * copy and person pages linked from Home, and the Edit profile and Delete account dialogs
 * (closed again with Cancel). The sign-in code for +91 90000 0000<user> comes from CODE_<user>
 * or the git-ignored firebase-config/TEST-NUMBERS.md and is never printed.
 *
 * Writes a11y-report/web-<date>.md and .json; exits with 1 when axe reports any violation.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { AxeBuilder } from '@axe-core/playwright';
import { chromium } from 'playwright-core';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const take = (flag, fallback) => {
  const at = args.indexOf(flag);
  return at >= 0 ? args.splice(at, 2)[1] : fallback;
};
const base = take('--url', 'http://localhost:8081').replace(/\/$/, '');
const user = take('--user', '2');
const headed = args.includes('--headed');

function code(n) {
  if (process.env[`CODE_${n}`]) return process.env[`CODE_${n}`];
  const file = join(root, 'firebase-config', 'TEST-NUMBERS.md');
  if (!existsSync(file)) return null;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\|\s*\+91\s*90000\s*0000(\d)\s*\|\s*(\d{6})\s*\|/);
    if (m && m[1] === String(n)) return m[2];
  }
  return null;
}
const signInCode = code(user);
if (!signInCode) {
  console.error(`No sign-in code for test user ${user} (CODE_${user} or TEST-NUMBERS.md).`);
  process.exit(2);
}

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const results = [];

const browser = await chromium.launch({ channel: 'chrome', headless: !headed });
// axe's Playwright helper needs a page that belongs to an explicit context.
const context = await browser.newContext({
  viewport: { width: 412, height: 915 },
  deviceScaleFactor: 2,
});
const page = await context.newPage();
let stoppedEarly = null;

async function settle() {
  await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1500);
}

async function scan(name) {
  await settle();
  const r = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  results.push({ name, url: page.url().replace(base, ''), violations: r.violations });
  console.log(`${name}: ${r.violations.length} rule(s) violated`);
}

async function go(path, name) {
  await page.goto(base + path, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await scan(name ?? path);
}

const text = (t) => page.getByText(t, { exact: false }).first();

try {
  // Signed out: Welcome, then the code screen.
  await go('/phone', 'Welcome (sign in)');
  await page.getByPlaceholder('98765 43210').fill(`900000000${user}`);
  await page.getByText('Send code', { exact: true }).click();
  await text('Enter the code').waitFor({ timeout: 120000 });
  await scan('Enter the code');
  await page.getByLabel('6-digit code').fill(signInCode);

  // A fresh browser is a new device: get through the contacts step.
  await page
    .getByText(/Find your people|Found .* people you know|None of your contacts|Add people|Home/)
    .first()
    .waitFor({ timeout: 60000 });
  await scan('After sign-in (contacts step or Home)');
  for (const label of ['Skip for now', 'Continue without', 'Continue']) {
    const b = page.getByText(label, { exact: true });
    if (await b.count()) {
      await b.first().click();
      break;
    }
  }
  await text('Home').waitFor({ timeout: 30000 });

  for (const [path, name] of [
    ['/', 'Home'],
    ['/search', 'Search tab'],
    ['/my-books', 'My books'],
    ['/loans', 'Loans'],
    ['/me', 'Me'],
    ['/wishlist', 'Wishlist'],
    ['/shelves', 'Collections'],
    ['/reading', 'Reading'],
    ['/add', 'Add books'],
    ['/contacts', 'Contacts'],
    ['/privacy', 'Privacy policy'],
  ]) {
    await go(path, name);
  }

  // Search with a query (circle results and the catalogue).
  await go('/search', 'Search tab');
  await page.getByPlaceholder('Does anyone have…?').fill('the');
  await scan('Search results');

  // Detail pages linked from Home.
  await go('/', 'Home');
  for (const [prefix, name] of [
    ['/book/', 'Book page'],
    ['/copy/', 'Copy page'],
    ['/person/', 'Person page'],
  ]) {
    const href = await page
      .locator(`a[href^="${prefix}"]`)
      .first()
      .getAttribute('href')
      .catch(() => null);
    if (href) await go(href, name);
    else console.log(`${name}: no link on Home, skipped`);
    if (href) await go('/', 'Home');
  }

  // Dialogs: open, scan, Cancel.
  await go('/me', 'Me');
  await page.getByText('Edit profile', { exact: true }).first().click();
  await scan('Edit profile dialog');
  await page.getByText('Cancel', { exact: true }).last().click();
  await page.getByText('Delete account', { exact: true }).last().click();
  await scan('Delete account check');
  await page.getByText('Cancel', { exact: true }).last().click();
} catch (e) {
  stoppedEarly = e.message.split('\n')[0];
  console.error(`Stopped early: ${stoppedEarly}`);
  const challenge = await Promise.race([
    page.locator('iframe[title*="challenge" i]').count(),
    new Promise((r) => setTimeout(() => r(0), 5000)),
  ]);
  if (challenge) {
    console.error('A reCAPTCHA challenge appeared; it has to be done by a person (--headed).');
  }
} finally {
  // A hung page must not keep the report from being written.
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 10000))]);
}

// --- Report -----------------------------------------------------------------------------------
const rules = new Map();
for (const s of results) {
  for (const v of s.violations) {
    const r = rules.get(v.id) ?? {
      id: v.id,
      impact: v.impact,
      help: v.help,
      helpUrl: v.helpUrl,
      tags: v.tags.filter((t) => t.startsWith('wcag')),
      screens: new Map(),
    };
    for (const n of v.nodes) {
      const key = n.target.join(' ');
      const screens = r.screens.get(key) ?? {
        html: n.html.slice(0, 160),
        summary: n.failureSummary,
        on: [],
      };
      if (!screens.on.includes(s.name)) screens.on.push(s.name);
      r.screens.set(key, screens);
    }
    rules.set(v.id, r);
  }
}
const order = { critical: 0, serious: 1, moderate: 2, minor: 3 };
const list = [...rules.values()].sort((a, b) => (order[a.impact] ?? 9) - (order[b.impact] ?? 9));
const cell = (s) =>
  String(s ?? '')
    .replace(/\|/g, '\\|')
    .replace(/\s+/g, ' ');

const outDir = join(root, 'a11y-report');
mkdirSync(outDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
const md = [
  `# Web accessibility audit (axe-core), ${stamp}`,
  '',
  ...(stoppedEarly ? [`**Incomplete: the run stopped early (${cell(stoppedEarly)}).**`, ''] : []),
  `Rules: ${TAGS.join(', ')}. Screens scanned: ${results.length} (${[...new Set(results.map((r) => r.name))].join(', ')}).`,
  '',
  `${list.length} rules violated, ${list.reduce((n, r) => n + r.screens.size, 0)} elements.`,
  '',
  '| Impact | Rule | WCAG | Elements | Screens | Help |',
  '|---|---|---|---|---|---|',
  ...list.map(
    (r) =>
      `| ${r.impact} | ${r.id} | ${r.tags.join(' ')} | ${r.screens.size} | ${cell([...new Set([...r.screens.values()].flatMap((x) => x.on))].join(', '))} | [${cell(r.help)}](${r.helpUrl}) |`
  ),
  '',
  '## Elements',
  '',
  ...list.flatMap((r) => [
    `### ${r.id} (${r.impact})`,
    '',
    ...[...r.screens.entries()].map(
      ([target, x]) => `- \`${cell(target)}\` on ${x.on.join(', ')}: ${cell(x.summary)}`
    ),
    '',
  ]),
].join('\n');
writeFileSync(join(outDir, `web-${stamp}.md`), md);
writeFileSync(join(outDir, `web-${stamp}.json`), JSON.stringify({ stamp, base, results }, null, 2));
console.log(`\n${list.length} rules violated. Report: ${join(outDir, `web-${stamp}.md`)}`);
// Nothing scanned or an early stop is a failed run, never a clean report.
process.exit(list.length || stoppedEarly || !results.length ? 1 : 0);
