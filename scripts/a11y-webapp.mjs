#!/usr/bin/env node
/**
 * axe-core (WCAG 2.1 A and AA rules) and a console-error check on the web app (apps/web),
 * signed in as a dev test user, at a desktop and a phone width.
 *
 *   npm run web:dev                 in one terminal (http://localhost:5173)
 *   npm run a11y:webapp             in another
 *   npm run a11y:webapp -- --url https://lendshelf-dev-app.web.app --user 5 --shots a11y-report/webapp
 *
 * Uses the Chrome installed on this computer (Playwright's `chrome` channel; nothing is
 * downloaded). The sign-in code for +91 90000 0000<user> comes from CODE_<user> or the
 * git-ignored firebase-config/TEST-NUMBERS.md and is never printed. On localhost the app skips
 * reCAPTCHA for test numbers once the script sets `lendshelf.testSignIn`; on a hosted URL run
 * with --headed and solve any challenge yourself.
 *
 * Writes a11y-report/webapp-<date>.md and .json; exits with 1 when axe reports a violation or a
 * page logs a console error.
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
const base = take('--url', 'http://localhost:5173').replace(/\/$/, '');
const user = take('--user', '5');
const headed = args.includes('--headed');
const shots = take('--shots', '');
// --widths 1280,412 and --pages /,/loans: limit the run.
const widths = take('--widths', '1280,412').split(',').map(Number);
const only = take('--pages', '');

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
const PAGES = [
  ['/', 'Home'],
  ['/search', 'Browse'],
  ['/browse/available', 'Available now'],
  ['/my-books', 'My books'],
  ['/shelves', 'Collections'],
  ['/add', 'Add a book'],
  ['/loans', 'Loans'],
  ['/loan-history', 'Loan history'],
  ['/me', 'Me'],
  ['/wishlist', 'Wishlist'],
  ['/reading', 'Reading'],
  ['/contacts', 'Contacts'],
  ['/privacy', 'Privacy'],
];
const results = [];

const browser = await chromium.launch({ channel: 'chrome', headless: !headed });
const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
await context.addInitScript(() => {
  try {
    localStorage.setItem('lendshelf.testSignIn', '1');
  } catch {
    // Storage blocked: sign-in falls back to reCAPTCHA (use --headed).
  }
});
const page = await context.newPage();
let errors = [];
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 300));
});
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message.slice(0, 300)}`));

async function settle() {
  await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1200);
}

async function scan(name, width) {
  await settle();
  const r = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const pageErrors = errors;
  errors = [];
  results.push({
    name,
    width,
    url: page.url().replace(base, ''),
    violations: r.violations,
    errors: pageErrors,
  });
  console.log(
    `${name} (${width}px): ${r.violations.length} rule(s) violated, ${pageErrors.length} console error(s)`
  );
  for (const v of r.violations)
    console.log(`  - ${v.id}: ${v.help} → ${v.nodes[0]?.target.join(' ')}`);
  for (const err of pageErrors) console.log(`  - console: ${err}`);
  if (shots) {
    mkdirSync(shots, { recursive: true });
    const file = `${String(results.length).padStart(2, '0')}-${width}-${name.toLowerCase().replace(/\W+/g, '-')}.png`;
    await page.screenshot({ path: join(shots, file) }).catch(() => {});
  }
}

let stoppedEarly = null;
try {
  await page.goto(`${base}/phone`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await scan('Welcome (sign in)', 1280);
  await page.getByLabel('Mobile number').fill(`900000000${user}`);
  await page.getByRole('button', { name: 'Send code' }).click();
  await page.getByRole('heading', { name: 'Enter the code' }).waitFor({ timeout: 120000 });
  await scan('Enter the code', 1280);
  await page.getByLabel('Digit 1 of 6').click();
  await page.keyboard.type(signInCode);
  await page.waitForURL((u) => !u.pathname.startsWith('/code'), { timeout: 60000 });
  await settle();
  if (new URL(page.url()).pathname === '/contacts') {
    await scan('Find your people (first run)', 1280);
    const skip = page.getByRole('button', { name: /Skip for now|Continue/ });
    if (await skip.count()) await skip.first().click();
    await page.waitForURL((u) => u.pathname !== '/contacts', { timeout: 30000 }).catch(() => {});
  }

  for (const width of widths) {
    await page.setViewportSize({ width, height: width > 600 ? 860 : 915 });
    for (const [path, name] of PAGES.filter(([p]) => !only || only.split(',').includes(p))) {
      await page.goto(base + path, { waitUntil: 'domcontentloaded', timeout: 120000 });
      await scan(name, width);
    }
  }

  // Detail pages: follow the first link of each kind from pages that list them.
  await page.setViewportSize({ width: 1280, height: 860 });
  for (const [from, pattern, name] of [
    ['/loans', '/loan/', 'A loan'],
    ['/my-books', '/copy/', 'My copy'],
    ['/search', '/person/', 'A person'],
    ['/browse/available', '/copy/', 'A friend’s copy'],
    ['/loan-history', '/loan/', 'A past loan'],
  ]) {
    await page.goto(base + from, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await settle();
    const href = await page
      .locator(`a[href^="${pattern}"]`)
      .first()
      .getAttribute('href', { timeout: 5000 })
      .catch(() => null);
    if (!href) {
      console.log(`${name}: no link on ${from}`);
      continue;
    }
    await page.goto(base + href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await scan(name, 1280);
    const book = await page
      .locator('a[href^="/book/"]')
      .first()
      .getAttribute('href', { timeout: 3000 })
      .catch(() => null);
    if (book && name === 'A friend’s copy') {
      await page.goto(base + book, { waitUntil: 'domcontentloaded', timeout: 120000 });
      await scan('A book', 1280);
    }
  }
} catch (e) {
  stoppedEarly = e.message.split('\n')[0];
  console.error(`Stopped early: ${stoppedEarly}`);
}
await browser.close().catch(() => {});

const date = new Date().toISOString().slice(0, 10);
const outDir = join(root, 'a11y-report');
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, `webapp-${date}.json`), JSON.stringify(results, null, 2));
const lines = [`# Web app check, ${date}`, '', `Base URL: ${base}. Test user ${user}.`, ''];
if (stoppedEarly) lines.push(`**Stopped early:** ${stoppedEarly}`, '');
lines.push('| Page | Width | Axe rules violated | Console errors |', '|---|---|---|---|');
for (const r of results) {
  const rules = r.violations.map((v) => `${v.id} (${v.nodes.length})`).join(', ') || 'none';
  lines.push(`| ${r.name} | ${r.width} | ${rules} | ${r.errors.length || 'none'} |`);
}
for (const r of results.filter((x) => x.violations.length || x.errors.length)) {
  lines.push('', `## ${r.name} (${r.width}px, ${r.url})`, '');
  for (const v of r.violations) {
    lines.push(`- **${v.id}** (${v.impact}): ${v.help}`);
    for (const n of v.nodes.slice(0, 5)) lines.push(`  - \`${n.target.join(' ')}\``);
  }
  for (const err of r.errors) lines.push(`- console: ${err}`);
}
writeFileSync(join(outDir, `webapp-${date}.md`), lines.join('\n') + '\n');
const bad = results.filter((r) => r.violations.length || r.errors.length).length;
console.log(
  `\n${results.length} scans, ${bad} with findings. Report: a11y-report/webapp-${date}.md`
);
process.exit(bad || stoppedEarly ? 1 : 0);
