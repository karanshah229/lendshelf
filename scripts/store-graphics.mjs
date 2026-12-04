#!/usr/bin/env node
/**
 * Play Store graphics, rendered with the Chrome on this computer (Playwright's `chrome` channel).
 *
 *   node scripts/store-graphics.mjs                  frame what is in docs/release/store/raw/
 *   node scripts/store-graphics.mjs --from-maestro   first copy the captures of the newest
 *                                                    maestro/store/screenshots.yaml run into raw/
 *
 * Maestro 2 saves `takeScreenshot` files under ~/.maestro/tests/<run>/<flow name>/takeScreenshot/,
 * not in the repo, hence --from-maestro.
 *
 * Writes to docs/release/store/:
 *   icon-512.png            the app icon at 512×512 (from assets/images/icon.png)
 *   feature-graphic.png     1024×500
 *   screenshot-<n>.png      1080×1920 phone screenshots with a caption, one per raw capture in
 *                           docs/release/store/raw/ (made by maestro/store/screenshots.yaml; see
 *                           docs/release/PLAY-STORE.md)
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright-core';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'docs', 'release', 'store');
const rawDir = join(out, 'raw');
mkdirSync(out, { recursive: true });

if (process.argv.includes('--from-maestro')) {
  // Run folders are named by date and time, so the last one sorted is the newest.
  const tests = join(homedir(), '.maestro', 'tests');
  const runs = existsSync(tests) ? readdirSync(tests).sort().reverse() : [];
  const run = runs
    .map((r) =>
      join(tests, r, 'Store screenshots', 'takeScreenshot', 'docs', 'release', 'store', 'raw')
    )
    .find((d) => existsSync(d));
  if (!run)
    throw new Error(
      `No "Store screenshots" run in ${tests}. Run maestro/store/screenshots.yaml first.`
    );
  mkdirSync(rawDir, { recursive: true });
  for (const f of readdirSync(run).filter((name) => name.endsWith('.png'))) {
    copyFileSync(join(run, f), join(rawDir, f));
    console.log(`docs/release/store/raw/${f}  (from ${run})`);
  }
}

// The icon's colours (assets/images/icon.png).
const C = { cream: '#F4EBD9', green: '#1F6F5F', red: '#C8573F', navy: '#2E3F57', amber: '#F2B544' };

// Caption per raw screenshot, by file name without the number prefix.
const CAPTIONS = {
  home: ['Everything that needs you,', 'on one screen'],
  browse: ['See what your friends', 'have on their shelves'],
  book: ['Find who has a book', 'and ask to borrow it'],
  'my-books': ['Your whole library,', 'and who has each book'],
  loans: ['Never forget', 'who has your books'],
  reading: ['Share what', 'you’re reading'],
};

const dataUrl = (file) => `data:image/png;base64,${readFileSync(file).toString('base64')}`;
const icon = dataUrl(join(root, 'assets', 'images', 'icon.png'));
const font = `'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif`;

const browser = await chromium.launch({ channel: 'chrome' });
async function render(html, width, height, file) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await page.setContent(`<!doctype html><html><body style="margin:0">${html}</body></html>`);
  await page.waitForLoadState('load');
  await page.screenshot({ path: join(out, file), clip: { x: 0, y: 0, width, height } });
  await page.close();
  console.log(`docs/release/store/${file}`);
}

try {
  await render(
    `<img src="${icon}" style="width:512px;height:512px;display:block">`,
    512,
    512,
    'icon-512.png'
  );

  await render(
    `<div style="width:1024px;height:500px;background:${C.cream};display:flex;align-items:center;
      gap:44px;padding:0 72px;box-sizing:border-box;font-family:${font};color:${C.navy}">
      <img src="${icon}" style="width:300px;height:300px;border-radius:56px;flex:none">
      <div>
        <div style="font-size:76px;font-weight:700;letter-spacing:-1px;line-height:1">LendShelf</div>
        <div style="font-size:36px;line-height:1.3;margin-top:22px;max-width:560px">
          Lend and borrow books with the people you know</div>
        <div style="display:flex;gap:10px;margin-top:28px">
          ${[C.green, C.red, C.navy, C.amber].map((c) => `<span style="width:56px;height:10px;border-radius:5px;background:${c}"></span>`).join('')}
        </div>
      </div>
    </div>`,
    1024,
    500,
    'feature-graphic.png'
  );

  const raws = existsSync(rawDir)
    ? readdirSync(rawDir)
        .filter((f) => /^\d+-.+\.png$/.test(f))
        .sort()
    : [];
  if (!raws.length) console.log('No raw screenshots in docs/release/store/raw/: skipped.');
  for (const [i, f] of raws.entries()) {
    const key = f.replace(/^\d+-/, '').replace(/\.png$/, '');
    const [l1, l2] = CAPTIONS[key] ?? [key, ''];
    // The Pixel 6a captures 1080×2400. Play wants at most 2:1, so the capture sits under a caption
    // on a 1080×1920 (9:16) card.
    await render(
      `<div style="width:1080px;height:1920px;background:${C.cream};font-family:${font};
        color:${C.navy};display:flex;flex-direction:column;align-items:center;box-sizing:border-box;
        padding-top:96px">
        <div style="font-size:64px;font-weight:700;line-height:1.2;text-align:center;letter-spacing:-0.5px">
          ${l1}<br>${l2}</div>
        <img src="${dataUrl(join(rawDir, f))}" style="margin-top:72px;height:1500px;border-radius:44px;
          border:10px solid ${C.navy};box-sizing:content-box">
      </div>`,
      1080,
      1920,
      `screenshot-${i + 1}.png`
    );
  }
} finally {
  await browser.close();
}
