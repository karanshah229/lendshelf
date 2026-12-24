/// <reference types="vitest/config" />
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA, type ManifestOptions } from 'vite-plugin-pwa';

/** `dev` (lendshelf-dev, the default) or `prod` (lendshelf-prod, never implicit). */
const APP_ENV = process.env.APP_ENV ?? 'dev';
if (!['dev', 'prod'].includes(APP_ENV))
  throw new Error(`APP_ENV must be dev or prod, not ${APP_ENV}`);

/** The registered web app's config, downloaded by `npm run firebase:config` (git-ignored). */
function firebaseWebConfig(): unknown {
  if (process.env.FIREBASE_WEB_JSON) return JSON.parse(process.env.FIREBASE_WEB_JSON);
  const file = fileURLToPath(new URL(`../../firebase-config/${APP_ENV}/web.json`, import.meta.url));
  if (!existsSync(file)) return null;
  return JSON.parse(readFileSync(file, 'utf8'));
}

/** Light theme background (index.css `--background`); the dark one is set in index.html. */
const BACKGROUND = '#ffffff';

/** Served as /manifest.webmanifest. Shortcuts, share target and screenshots come later. */
const manifest: Partial<ManifestOptions> = {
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
};

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    tailwindcss(),
    // Tests never build or register a service worker.
    mode === 'test'
      ? null
      : VitePWA({
          strategies: 'injectManifest',
          srcDir: 'src',
          filename: 'sw.ts',
          scope: '/',
          registerType: 'prompt',
          // src/features/pwa/register-sw.ts registers it, in production builds only.
          injectRegister: false,
          manifest,
          // The glob below already precaches every icon.
          includeManifestIcons: false,
          injectManifest: {
            // The app shell, lazily loaded pages and the barcode reader's .wasm; no source maps.
            globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2,wasm}'],
            globIgnores: ['**/*.map'],
            // The Firebase entry chunk is ~1.3 MB and the zxing .wasm about 1 MB.
            maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
          },
          devOptions: { enabled: false },
        }),
  ],
  define: {
    // Read by @lendshelf/core (invite text); unset, the text asks for the app link.
    'process.env.EXPO_PUBLIC_INVITE_URL': JSON.stringify(process.env.EXPO_PUBLIC_INVITE_URL ?? ''),
    __APP_ENV__: JSON.stringify({
      appEnv: APP_ENV,
      firebaseWeb: mode === 'test' ? null : firebaseWebConfig(),
    }),
  },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    // One copy of each, shared with @lendshelf/core.
    dedupe: ['react', 'react-dom', 'firebase', 'zustand'],
  },
  server: { port: 5173, strictPort: true },
  // The Firebase SDK (auth, Firestore, functions, storage) is most of the entry chunk.
  build: { sourcemap: true, chunkSizeWarningLimit: 1300 },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx'],
      reporter: ['text-summary', 'lcov'],
    },
  },
}));
