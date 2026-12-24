/**
 * Makes the web app's icons (manifest, home screen, favicon) from the phone app's icon.
 * The PNGs are committed; run this again only when the app icon changes:
 *
 *   node apps/web/scripts/pwa-icons.mjs
 *
 * Writes to apps/web/public:
 *   pwa-192x192.png, pwa-512x512.png   "any" icons (the full icon, cream background)
 *   maskable-icon-512x512.png          Android's adaptive shape: the books inside the safe zone
 *   apple-touch-icon.png               iPhone home screen, 180 px
 *   monochrome-icon-512x512.png        one-colour silhouette (Android themed icons, badges)
 *   notification-badge.png             96 px white silhouette for the Android status bar
 *   favicon.ico                        48 px
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { generateAssets } from '@vite-pwa/assets-generator/api/generate-assets';
import { instructions } from '@vite-pwa/assets-generator/api/instructions';
import sharp from 'sharp';

const root = new URL('../../../', import.meta.url);
const source = new URL('assets/images/icon.png', root);
const monochrome = new URL('assets/images/android-icon-monochrome.png', root);
const out = fileURLToPath(new URL('apps/web/public/', root));

/** The icon's background, so padding blends in. */
const CREAM = '#F5ECD9';

/** @type {import('@vite-pwa/assets-generator/config').Preset} */
const preset = {
  transparent: { sizes: [192, 512], padding: 0, favicons: [[48, 'favicon.ico']] },
  // The safe zone is the middle 80% circle; 0.2 keeps the books' corners inside it.
  maskable: { sizes: [512], padding: 0.2, resizeOptions: { background: CREAM } },
  apple: { sizes: [180], padding: 0, resizeOptions: { background: CREAM } },
  assetName: (type, size) => {
    if (type === 'apple') return 'apple-touch-icon.png';
    const name = type === 'maskable' ? 'maskable-icon' : 'pwa';
    return `${name}-${size.width}x${size.height}.png`;
  },
};

/**
 * The notification badge: Android shows only its alpha, in white, in the status bar. The
 * silhouette fills most of the 96 px (the safe-zone padding of the source is trimmed).
 */
export async function notificationBadge(input) {
  const alpha = await sharp(input)
    .ensureAlpha()
    .trim()
    .resize(84, 84, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .extend({ top: 6, bottom: 6, left: 6, right: 6, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .extractChannel('alpha')
    .toBuffer();
  return sharp({ create: { width: 96, height: 96, channels: 3, background: '#FFFFFF' } })
    .joinChannel(alpha)
    .png({ compressionLevel: 9 })
    .toBuffer();
}

const image = await readFile(source);
const plan = await instructions({
  imageResolver: () => image,
  imageName: fileURLToPath(source),
  preset,
  faviconPreset: '2023',
  htmlLinks: { xhtml: false, includeId: false },
  basePath: '/',
  resolveSvgName: (name) => name,
});
await generateAssets(plan, true, out);

// White on transparent, padded to the same safe zone as the maskable icon.
const mono = await sharp(await readFile(monochrome))
  .resize(410, 410)
  .extend({ top: 51, bottom: 51, left: 51, right: 51, background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png({ compressionLevel: 9 })
  .toBuffer();
await writeFile(`${out}monochrome-icon-512x512.png`, mono);
await writeFile(
  `${out}notification-badge.png`,
  await notificationBadge(await readFile(monochrome))
);
console.log('Icons written to', out);
