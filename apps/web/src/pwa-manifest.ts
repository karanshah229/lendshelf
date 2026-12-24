import type { ManifestOptions } from 'vite-plugin-pwa';

/** Light theme background (index.css `--background`); the dark one is set in index.html. */
export const BACKGROUND = '#ffffff';

/** Served as /manifest.webmanifest (vite-plugin-pwa writes it from this). */
export const manifest: Partial<ManifestOptions> = {
  id: '/',
  start_url: '/?source=pwa',
  scope: '/',
  display: 'standalone',
  display_override: ['standalone'],
  name: 'LendShelf: Book Lending',
  short_name: 'LendShelf',
  description: 'Share books with friends and family: see who has what, lend and borrow.',
  lang: 'en',
  dir: 'ltr',
  categories: ['books', 'lifestyle'],
  theme_color: BACKGROUND,
  background_color: BACKGROUND,
  // Opening it again (or from a notification) reuses the open window. Chrome only.
  launch_handler: { client_mode: 'focus-existing' },
  // Made by scripts/pwa-icons.mjs from the phone app's icon.
  icons: [
    { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: '/maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    {
      src: '/monochrome-icon-512x512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'monochrome',
    },
  ],
  // Long-press the app icon (Android) or right-click it (desktop). Icons: scripts/pwa-icons.mjs.
  shortcuts: [
    {
      name: 'Add a book',
      short_name: 'Add book',
      description: 'Scan a barcode or search for a book to add',
      url: '/add?mode=scan&source=shortcut',
      icons: [{ src: '/shortcuts/add-96x96.png', sizes: '96x96', type: 'image/png' }],
    },
    {
      name: 'Loans',
      short_name: 'Loans',
      description: 'See who has your books, and whose you have',
      url: '/loans',
      icons: [{ src: '/shortcuts/loans-96x96.png', sizes: '96x96', type: 'image/png' }],
    },
    {
      name: 'Search',
      short_name: 'Search',
      description: 'Search the books your friends can lend',
      url: '/search',
      icons: [{ src: '/shortcuts/search-96x96.png', sizes: '96x96', type: 'image/png' }],
    },
  ],
  // "Share" a book page or an ISBN from another app (Android and desktop Chrome): the Add page
  // works out what it was (features/add/shared-book.ts).
  share_target: {
    action: '/add',
    method: 'GET',
    params: { title: 'title', text: 'text', url: 'url' },
  },
  // Chrome's richer install sheet. Made by scripts/pwa-screenshots.mjs; not precached.
  screenshots: [
    {
      src: '/screenshots/my-books.webp',
      sizes: '1080x2210',
      type: 'image/webp',
      form_factor: 'narrow',
      label: 'Scan your shelf',
    },
    {
      src: '/screenshots/search.webp',
      sizes: '1080x2210',
      type: 'image/webp',
      form_factor: 'narrow',
      label: 'Find any book',
    },
    {
      src: '/screenshots/loans.webp',
      sizes: '1080x2210',
      type: 'image/webp',
      form_factor: 'narrow',
      label: 'See who has what',
    },
  ],
};

/** Left out of the service worker's precache: source maps, and screenshots only the install
 * sheet fetches. */
export const PRECACHE_IGNORES = ['**/*.map', 'screenshots/**'];
