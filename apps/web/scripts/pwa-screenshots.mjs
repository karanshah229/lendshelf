/**
 * Makes the install sheet's screenshots (manifest `screenshots`) from full-screen phone
 * captures (1080x2400, e.g. `adb exec-out screencap -p`). The WebPs are committed; run this
 * again only when the screens change:
 *
 *   node apps/web/scripts/pwa-screenshots.mjs <folder with the captures>
 *
 * Crops off Android's status bar (top 130 px) and gesture bar (bottom 60 px), leaving
 * 1080x2210, and writes apps/web/public/screenshots/*.webp. They are not precached (see
 * `globIgnores` in vite.config.ts): only the install sheet fetches them.
 */
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import sharp from 'sharp';

/** Capture file → screenshot name (keep in step with `screenshots` in vite.config.ts). */
const SHOTS = [
  ['26-mybooks-fixed.png', 'my-books'],
  ['28-results.png', 'search'],
  ['23-offline-loans.png', 'loans'],
];
const TOP = 130;
const BOTTOM = 60;

const from = process.argv[2];
if (!from) {
  console.error('Usage: node apps/web/scripts/pwa-screenshots.mjs <folder with the captures>');
  process.exit(1);
}
const out = fileURLToPath(new URL('../public/screenshots/', import.meta.url));
await mkdir(out, { recursive: true });

for (const [file, name] of SHOTS) {
  const image = sharp(join(from, file));
  const { width, height } = await image.metadata();
  const target = join(out, `${name}.webp`);
  await image
    .extract({ left: 0, top: TOP, width, height: height - TOP - BOTTOM })
    .webp({ quality: 82 })
    .toFile(target);
  console.log(target);
}
