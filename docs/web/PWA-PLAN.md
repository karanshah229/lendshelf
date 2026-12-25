# LendShelf PWA plan

Status (24 Dec 2026): all five phases are live on prod at https://lendshelf.web.app, tested on Android (iPhone not tested yet).

**Pending (logged 25 Dec 2026): iPhone test.** Nothing has been tried on an iPhone yet. A tester with an iPhone should run the "iPhone, needs you or a tester" checklist under Testing against prod: install from Safari with Share → Add to Home Screen, sign in (the installed app needs its own sign-in), check offline start, scan a barcode, then allow notifications and send a borrow request from another account. Check that the notification arrives, that tapping it opens the loan and that the icon shows the badge. Shortcuts and sharing into the app don't exist on iOS, so skip those.

Phase 4 (push and badge) is live: FCM web tokens in `users/{uid}.webPushTokens` (rules allow 5), the FCM transport in `functions/src/lib/push.ts`, Me → "Notifications on this device", a one-time "Turn on" toast after a borrow request or a lend, the service worker's `push` and `notificationclick` handlers, the status-bar badge icon and `setAppBadge`. Someone with both the Play app and the web app gets each push on both; they can turn web notifications off for that browser in Me.
Phase 5 (extras) is live: shortcuts, the share target and three phone screenshots.

Phases 4 and 5 tested on the Pixel 6a (Android 17, Chrome 159): "Turn on" in Me shows Android's permission dialog and saves the token; a test push and a real borrow request from another account both arrived as LendShelf notifications while the app was closed, and tapping opened the right page (the loan); long-press shows the three shortcuts and "Add book" opens Scan; sharing an Amazon link opened "Add this book" with the right title; Chrome's install sheet shows the screenshots. Fixed on the way: the service worker no longer precaches the manifest, because an install read a stale one (no shortcuts) from the cache.

Tested on a Pixel 6a (Android 17, Chrome 159), installed from Chrome's prompt: offline start, offline loans from the Firestore cache, the update prompt, Back closing dialogs, the keyboard, the camera scanner and the contact picker. Fixes from that run: My books leads with Scan on phones, the tab bar hides while the keyboard is up, the reCAPTCHA badge goes after sign-in, storage persistence is asked again in the installed app. Known Android limit: in dark mode the thin system strip under the tab bar stays white, because Chrome paints it from the manifest's single background colour. iPhone is not yet tested on a device.

Goal: make https://lendshelf.web.app an installable app (a PWA) with its own icon, offline start, an app badge and push notifications. It is for iPhone users (there is no iOS app) and Android users alike: some Android users asked for it instead of the Play app. Desktop users get it too. Every feature works on both phones; where a browser lacks something, the app gets the same result another way.

This also covers phase 6 of [WEB-APP-PLAN.md](WEB-APP-PLAN.md) (web push), because on iPhone a web app can receive push only once it is installed on the Home Screen.

## What works where

| Feature | iPhone (iOS 26, Safari) | Android (Chrome) | Desktop Chrome/Edge |
|---|---|---|---|
| Install | Share → Add to Home Screen (iOS 26 opens it as a web app by default); our guide shows the steps | Chrome's install prompt, from our "Install app" button; Samsung Internet and Firefox via their menu | Install prompt |
| Opens without browser bars, own icon, splash | Yes | Yes (installed as a WebAPK) | Yes |
| Opens with no connection | Yes, once cached | Yes | Yes |
| Push notifications | Yes, once installed, after a tap | Yes, installed or not | Yes |
| Badge count on the icon | Yes, installed | Yes (a dot or count, depending on the launcher) | Yes |
| Scan a barcode | Yes: a WebAssembly barcode reader (`barcode-detector` with zxing-wasm), because Safari has no `BarcodeDetector` | Yes: built-in `BarcodeDetector`, same fallback if missing | Built-in on macOS, fallback elsewhere |
| Add people from contacts | Type the name and number (Safari has no contact picker) | Pick from contacts (Contact Picker API), or type | Type |
| Share a link into LendShelf (share target) | No (Safari doesn't support it); paste the link into Add instead | Yes | Yes |
| SMS code autofill | Yes (`autocomplete="one-time-code"`) | Yes (same attribute; Chrome offers the code from the SMS) | n/a |
| Links to lendshelf.web.app open the installed app | No (iOS opens Safari) | Yes (the Play app claims no web links, so nothing conflicts) | Yes, if link capturing is on |

One catch on iPhone: the Home Screen app has its own storage, separate from Safari. A user who signed in in Safari has to sign in again in the installed app. The install guide should say so. On Android the installed app shares Chrome's storage, so a sign-in in Chrome carries over.

## How it fits together

```mermaid
flowchart LR
  U[User opens lendshelf.web.app] --> SW[Service worker<br/>caches the app shell]
  SW --> A[App opens offline]
  U --> M[manifest.webmanifest<br/>name, icons, shortcuts]
  M --> I[Install: Chrome prompt or<br/>iPhone Share → Add to Home Screen]
  I --> P[Ask for notifications<br/>after a tap, installed only]
  P --> T[FCM web token saved<br/>on users/uid]
  T --> F[functions/src/lib/push.ts<br/>sends to Expo and FCM tokens]
  F --> SW
```

## Choices

| Area | Choice | Why |
|---|---|---|
| Tooling | `vite-plugin-pwa` 2.0 (supports Vite 8) with Workbox 7.4, `injectManifest` strategy | We need our own service worker file for push and notification clicks; `generateSW` can't hold that code |
| Updates | `registerType: 'prompt'`: a toast "A new version is ready" with Reload | Installed apps stay open for days; a silent reload could drop a half-filled form |
| App shell cache | Precache the built JS, CSS, fonts and icons; network-first for `index.html` | Opens offline and still picks up new deploys straight away |
| Covers | Runtime cache, cache-first, about 300 entries and 30 days, for Open Library, Google Books and Firebase Storage images | Shelves look right offline without filling the phone |
| Never cached by the service worker | Firestore, Auth, Cloud Functions and reCAPTCHA requests | They handle their own state; caching them breaks sign-in and live data |
| Offline data | Turn on Firestore's persistent IndexedDB cache with the multi-tab manager in `packages/core/firebase/index.ts` (web only; today it keeps data in memory) | Books and loans show offline, and edits made offline sync on reconnect |
| Push transport | Firebase Cloud Messaging for the web (`firebase/messaging`, VAPID key), sent with the Admin SDK next to the existing Expo push | It is already our backend, it works on iOS 16.4+ Home Screen apps, and Chrome and Edge get it for free |
| Declarative Web Push (Safari 18.4+) | Not now. Revisit if FCM supports it | It shows a notification without a service worker, but we need the service worker anyway, and FCM sends classic Web Push, which Safari still supports |
| Install button | Our own "Install app" item on Me and a dismissible banner, using `beforeinstallprompt` on Chrome and Edge; on iPhone Safari, a short "Share → Add to Home Screen" guide with a picture | iPhone has no install prompt to call. The new `<install>` element and `navigator.install()` are still Chrome origin trials (to Chrome 153), so they wait |
| Android | Offer the install on Android like everywhere else, even when the Play app is installed. No `related_applications` preference | Android users asked for it; the two can sit side by side |
| Barcode scanning | Built-in `BarcodeDetector` where it exists, otherwise the `barcode-detector` package (zxing-wasm). The `.wasm` file is bundled and precached, not loaded from a CDN | Scanning works on iPhone and offline |
| Contacts | Contact Picker API where it exists (Android Chrome); typing a name and number everywhere | Android users don't have to type numbers they already have |

## Manifest

Served at `/manifest.webmanifest` with `Content-Type: application/manifest+json`.

- `id: "/"`, `start_url: "/?source=pwa"`, `scope: "/"`, `display: "standalone"`.
- `name: "LendShelf: Book Lending"`, `short_name: "LendShelf"`, `description`, `lang: "en"`, `dir: "ltr"`, `categories: ["books", "lifestyle"]`.
- `theme_color` and `background_color` matching the light theme, plus `<meta name="theme-color" media="(prefers-color-scheme: dark)">` for dark, because the manifest has one colour only.
- Icons: 192 and 512 `any`, 512 `maskable` with a safe zone, a `monochrome` icon, and a 180 px `apple-touch-icon`. Generate them with `@vite-pwa/assets-generator` from the existing app icon.
- `screenshots`: three narrow (phone) ones, 1080x2210 WebP labelled "Scan your shelf", "Find any book" and "See who has what", so Chrome shows the richer install sheet. `scripts/pwa-screenshots.mjs` crops them from phone captures; the service worker doesn't precache them. No wide (desktop) screenshot yet, so desktop Chrome shows the plain install dialog.
- `shortcuts`: Add a book (`/add?mode=scan&source=shortcut`), Loans, Search, each with a 96 px glyph icon from `scripts/pwa-icons.mjs`.
- `launch_handler: { client_mode: "focus-existing" }`, so opening it again or tapping a notification reuses the open window. Chrome only; others ignore it.
- `share_target`: GET `/add?title=…&text=…&url=…`. Android and desktop Chrome only. `features/add/shared-book.ts` works out what was shared, in this order:
  - an ISBN in a link: Open Library `/isbn/…`, an Amazon `/dp/` or `/gp/product/` ASIN that passes the ISBN-10 check, an `isbn=` parameter, or an ISBN-13 anywhere in the link. It opens the same lookup as a typed ISBN.
  - an ISBN-10 or ISBN-13 with a valid check digit in the title or text.
  - an Open Library work or a Google Books volume, opened with `resolveBook`.
  - otherwise the title, or the text without its links, goes into the Search tab. An Open Library edition link has no lookup of its own, so it's searched too.
  The share params are then removed from the address (`replace`), so Back and refresh don't run it again. Signed out, the gate keeps the whole link, query string included, and opens it after sign-in.
- `display_override: ["standalone"]`, no `related_applications`.

`index.html` also gets: `viewport-fit=cover`, `apple-mobile-web-app-title`, `apple-mobile-web-app-status-bar-style` = `default` and a link to the manifest.

## Changes to the app

- **Safe areas.** The bottom bar already pads for `safe-area-inset-bottom`. Add top padding for the notch and the status bar in standalone mode, using `@media (display-mode: standalone)`.
- **Standalone details.** Hide links that only make sense in a browser tab. Make sure every page has a visible back arrow, because a standalone app has no browser Back button on iPhone.
- **Android Back button.** In an installed app the system Back gesture goes back in history, and on the first page it closes the app. Open dialogs and sheets push a history entry, so Back closes the dialog instead of leaving the page.
- **Android keyboard.** `interactive-widget=resizes-content` in the viewport, so the keyboard shrinks the page and the bottom bar never covers a field.
- **Status bar colour.** `theme-color` for light and dark, so the Android status bar and task switcher match the theme.
- **No pull-to-refresh** in installed apps on either phone. Data is live from Firestore, so nothing needs it; the offline banner says when it isn't live.
- **Offline banner.** "You're offline. Changes will sync when you're back." Search, Add by ISBN and sign-in are disabled while offline, each with a reason.
- **Badge.** `navigator.setAppBadge(needsYouCount)` beside the tab-title count already in `app-shell.tsx`. The service worker also sets the badge when a push arrives.
- **Notifications.**
  - Reuse `features/push-ask` in core for when to ask, after a lend or borrow request and never at first launch.
  - On iPhone, ask only when the app is installed (`display-mode: standalone`), and always from a button tap.
  - Save the token in `users/{uid}.webPushTokens`, with up to 5 tokens, by updating the Firestore rules (`validPushTokens`).
  - Remove the token on sign-out.
  - The service worker's `notificationclick` handler opens the same route that `lib/notification-routes.ts` gives the phone app.
- **Server.**
  - Extend `functions/src/lib/push.ts` with a second transport: FCM `sendEachForMulticast` to `webPushTokens`, with the same title, body and route.
  - Drop tokens that FCM reports as unregistered.
  - Integration tests run on the emulator with a fake messaging client.
- **Hosting.**
  - Serve `sw.js` and the manifest with `Cache-Control: no-cache`; the current `**` rule already does this.
  - Add a `Service-Worker-Allowed` header only if the worker moves out of the root.
  - Keep `/assets/**` immutable.

## Phases

| Phase | Work | Done when | Size |
|---|---|---|---|
| 1. Installable | Manifest, icons, iOS meta tags, service worker with app-shell precache, update toast, safe areas | It installs on Chrome and on an iPhone, opens standalone, and opens with no connection after the first visit | M |
| 2. Offline data | Firestore persistent cache, covers cache, offline banner, disabled online-only actions | Shelves, loans and book pages show offline; an edit made offline syncs | S |
| 3. Install guide | Me → Install app and a dismissible banner: Chrome's prompt on Android and desktop, the Share-sheet guide on iPhone, menu steps for other Android browsers; hidden once installed | A new user on either phone can install without help | S |
| 3b. Feature gaps | Barcode scanning on iPhone (zxing-wasm), contact picker on Android, Android Back closes dialogs, keyboard and status bar fixes | Scanning works on both phones; an Android user can add people from contacts | S |
| 4. Push and badge | FCM web, token storage and rules, the second transport in `push.ts`, notification clicks, Badging API, a monochrome badge icon for the Android status bar | A lend request reaches an installed iPhone app, an Android phone and a desktop window, and opens the right page | M |
| 5. Extras (built, not deployed) | Shortcuts, share target, screenshots for the install sheet (phone only; no wide one) | Long-pressing the icon shows shortcuts; sharing a link from Chrome on Android opens Add | S |

Each phase goes to dev first (no approval needed), then to prod after you test it there.

## Testing

- **Unit:**
  - Vitest for the install-state hook, the offline banner, the share-target parser, badge updates and token save and remove.
  - Functions tests for the FCM transport and for pruning bad tokens.
- **Browser, by me:**
  - In Chrome, check the Application panel: manifest errors, the service worker, offline mode and an installed window.
  - Run a scripted check that the service worker registers, the manifest parses and `/` loads offline.
  - Lighthouse no longer has a PWA score, so these checks replace it.
- **iPhone, needs you or a tester:**
  - Install from Safari and sign in as a test user.
  - Go offline and reopen the app.
  - Allow notifications, then send a lend request from another account.
  - Check the badge and that tapping the notification opens the right page.
  - I can't run an iPhone, so I'll write this as a short checklist for a closed-test tester.
- **Accessibility:** the existing axe run (`scripts/a11y-webapp.mjs`) also covers the banner, the guide and the update toast.

## Risks

| Risk | What we do |
|---|---|
| iPhone push stops after a while for some home-screen apps (reported on Apple's forums) | Keep the in-app "Needs you" count and badge as the main signal; push is extra |
| Someone with both the Play app and the installed web app gets every push twice | Web push is asked for only from the web app, and Me → Notifications can turn it off for this device |
| Phone sign-in (reCAPTCHA) acting up in a standalone iPhone window | Test it first in phase 1; if it fails, open sign-in in Safari and explain why |
| A stale service worker serving an old app after a deploy | Network-first `index.html`, the update toast, and a kill-switch worker we can deploy if needed |
| Storage evicted on iPhone if the app isn't opened for weeks | Ask for `navigator.storage.persist()` after sign-in; the data lives in Firestore anyway |

## Sources checked

- [WebKit: Meet Declarative Web Push](https://webkit.org/blog/16535/meet-declarative-web-push/)
- [WebKit features in Safari 26.0](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/)
- [PWAs on iOS and Safari (openpwa.net)](https://openpwa.net/reference/platforms/ios-safari/)
- [Chrome: the HTML install element origin trial](https://developer.chrome.com/blog/install-element-ot)
- [Chrome: manifest localization](https://developer.chrome.com/blog/manifest-localization)
- [Chrome: changes to web app updates](https://developer.chrome.com/blog/improvements-to-web-app-updates)
- [W3C Web Application Manifest](https://w3.org/TR/appmanifest)
- [Firebase: FCM for Safari](https://firebase.blog/posts/2023/08/fcm-for-safari)
- [Firebase: FCM in web apps](https://firebase.google.com/docs/cloud-messaging/js/client)
- `vite-plugin-pwa` 2.0.0 on npm: peer `vite ^8`, `workbox-build ^7.4.1`
