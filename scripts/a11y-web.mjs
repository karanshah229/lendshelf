#!/usr/bin/env node
/**
 * axe-core (WCAG 2.1 A and AA rules) on the web build, signed in as a dev test user.
 *
 *   npm run dev:web            in one terminal (http://localhost:8081)
 *   npm run a11y:web           in another
 *   npm run a11y:web -- --url http://localhost:8082 --user 2
 *
 * Uses the Chrome installed on this computer (Playwright's `chrome` channel; nothing is
 * downloaded). Scans the sign-in screens, every tab, the main secondary screens, a book page from
 * the search results, a copy on it and that copy's owner, and the Edit profile and Delete account
 * dialogs (closed again with Cancel). A dev build on localhost skips reCAPTCHA for the test numbers
 * because the script flags the browser (src/lib/firebase/index.ts). The sign-in code for +91 90000 0000<user> comes from CODE_<user>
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
// --shots <dir>: also save a screenshot of every scanned screen there.
const shots = take('--shots', '');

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
// Tells a dev build on localhost to skip reCAPTCHA for the test numbers (src/lib/firebase/index.ts).
await context.addInitScript(() => {
  try {
    localStorage.setItem('lendshelf.testSignIn', '1');
  } catch {
    // Storage blocked: sign-in falls back to reCAPTCHA (use --headed).
  }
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
  if (shots) {
    mkdirSync(shots, { recursive: true });
    const file = `${String(results.length).padStart(2, '0')}-${name.toLowerCase().replace(/W+/g, '-')}.png`;
    await page.screenshot({ path: join(shots, file) }).catch(() => {});
  }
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
  await page.getByPlaceholder('6-digit code').fill(signInCode);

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
    ['/loan-history', 'Loan history'],
    ['/browse/available', 'Available now list'],
    ['/browse/new', 'New this week list'],
    ['/browse/popular', 'Popular list'],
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

  // The Ask sheet, opened from the Available now list. Nothing is sent: Escape closes it.
  await go('/browse/available', 'Available now list');
  try {
    await page
      .getByRole('button', { name: /^Ask/ })
      .and(page.locator('*:visible'))
      .first()
      .click({ timeout: 15000 });
    // Home's hidden "Available to borrow" heading is still in the page: wait for a visible title.
    await page
      .getByText(/^Ask .+ to borrow$/)
      .and(page.locator('*:visible'))
      .first()
      .waitFor({ timeout: 15000 });
    await scan('Ask sheet');
    await page.keyboard.press('Escape');
  } catch (e) {
    console.log(`Ask sheet: skipped (${e.message.split('\n')[0]})`);
  }

  // Search with a query (circle results and the catalogue).
  await go('/search', 'Search tab');
  const searchBox = page.getByPlaceholder('Does anyone have…?');
  await searchBox.fill('the');
  await scan('Search results');
  // A seeded book another person owns (maestro/README.md, test data): Asha's Atomic Habits.
  await searchBox.fill('Atomic Habits');
  await page
    .getByText('In your circle')
    .first()
    .waitFor({ timeout: 30000 })
    .catch(() => {});

  // Detail pages, reached the way a person does (the rows are buttons, not links): a search
  // result, a copy on its book page, then that copy's owner.
  async function open(target, url, name) {
    try {
      // Screens visited earlier stay in the page, hidden: click only what is on screen.
      await target.and(page.locator('*:visible')).first().click({ timeout: 15000 });
      await page.waitForURL(url, { timeout: 30000 });
      await scan(name);
      return true;
    } catch (e) {
      const shot = `web-skipped-${name.toLowerCase().replace(/\W+/g, '-')}.png`;
      mkdirSync(join(root, 'a11y-report'), { recursive: true });
      await page.screenshot({ path: join(root, 'a11y-report', shot) }).catch(() => {});
      console.log(`${name}: skipped (${e.message.split('\n')[0]}); see a11y-report/${shot}`);
      return false;
    }
  }
  // The circle result is a button that starts with the title.
  const bookResult = page.getByRole('button').filter({ hasText: /^Atomic Habits/ });
  (await open(bookResult, /\/book\//, 'Book page')) &&
    (await open(
      // A friend's Who has it row, e.g. "Asha Rao, Available" (not "You, …": no Owner row).
      page.getByRole('button', {
        name: /^(?!You,)[^,]+, (Available|Lent|Not lending|Requested|With you)/,
      }),
      /\/copy\//,
      'Copy page'
    )) &&
    (await open(
      // The owner row: its subtitle is the pickup note or See their other books.
      page.getByRole('button').filter({ hasText: /See their other books|Pickup:/ }),
      /\/person\//,
      'Person page'
    ));

  // Dialogs: open, scan, Cancel.
  await go('/me', 'Me');
  // The button shows Edit; Edit profile is its accessible name.
  await page.getByRole('button', { name: 'Edit profile' }).first().click();
  await scan('Edit profile dialog');
  await page.getByText('Cancel', { exact: true }).last().click();
  await page.getByText('Delete account', { exact: true }).last().click();
  await scan('Delete account check');
  await page.getByText('Cancel', { exact: true }).last().click();

  // The feature tour from Me: every step, then Done.
  await page.getByText('Take the tour', { exact: true }).last().click();
  for (let i = 1; ; i++) {
    const tip = page.getByRole('dialog').getByText(/^\d+ of \d+$/);
    await tip.waitFor({ timeout: 15000 });
    const [, total] = (await tip.textContent()).match(/of (\d+)/);
    await scan(`Tour step ${i} of ${total}`);
    if (i >= Number(total)) {
      await page.getByRole('button', { name: 'Done' }).click();
      break;
    }
    await page.getByRole('button', { name: 'Next' }).click();
    await page
      .getByRole('dialog')
      .getByText(`${i + 1} of ${total}`)
      .waitFor({ timeout: 15000 });
  }
} catch (e) {
  stoppedEarly = e.message.split('\n')[0];
  console.error(`Stopped early: ${stoppedEarly}`);
  mkdirSync(join(root, 'a11y-report'), { recursive: true });
  await page
    .screenshot({ path: join(root, 'a11y-report', 'web-stopped.png') })
    .then(() => console.error('Screenshot: a11y-report/web-stopped.png'))
    .catch(() => {});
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
