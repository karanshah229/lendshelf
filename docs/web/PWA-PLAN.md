# LendShelf PWA plan

Status (23 Dec 2026): plan only, nothing built yet.

Goal: make https://lendshelf.web.app an installable app (a PWA) with its own icon, offline start, an app badge and push notifications. The main audience is iPhone users, because there is no iOS app. Android users keep the Play app. Desktop and Android Chrome users get the PWA as a bonus.

This also covers phase 6 of [WEB-APP-PLAN.md](WEB-APP-PLAN.md) (web push), because on iPhone a web app can receive push only once it is installed on the Home Screen.

## What iPhone users get, and what they don't

| Feature | iPhone (iOS 26, installed from Safari) | Android Chrome | Desktop Chrome/Edge |
|---|---|---|---|
| Home Screen icon, opens without browser bars | Yes. Since iOS 26, "Add to Home Screen" opens sites as web apps by default | Yes, with an install prompt | Yes, with an install prompt |
| App opens with no connection | Yes, once cached | Yes | Yes |
| Push notifications | Yes, only when installed and the user allows it from a tap | Yes | Yes |
| Badge count on the icon | Yes (Badging API), installed only | Yes | Yes |
| Scan a barcode | No: Safari has no `BarcodeDetector`, so ISBN search by typing stays the fallback | Yes | Chrome on macOS only |
| Pick contacts to sync | No (no Contact Picker in Safari) | Yes | No |
| Share a book link into LendShelf (share target) | No | Yes | Yes |
| SMS code autofill | Yes (`autocomplete="one-time-code"` is already set) | Yes | n/a |

One catch on iPhone: the Home Screen app has its own storage, separate from Safari. A user who signed in in Safari has to sign in again in the installed app. The install guide should say so.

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
| Android | `related_applications` points to the Play app, `prefer_related_applications: false`. Hide our install banner when the Play app is installed (`getInstalledRelatedApps`) | Android users should keep using the native app; the PWA stays an option |

## Manifest

Served at `/manifest.webmanifest` with `Content-Type: application/manifest+json`.

- `id: "/"`, `start_url: "/?source=pwa"`, `scope: "/"`, `display: "standalone"`.
- `name: "LendShelf: Book Lending"`, `short_name: "LendShelf"`, `description`, `lang: "en"`, `dir: "ltr"`, `categories: ["books", "lifestyle"]`.
- `theme_color` and `background_color` matching the light theme, plus `<meta name="theme-color" media="(prefers-color-scheme: dark)">` for dark, because the manifest has one colour only.
- Icons: 192 and 512 `any`, 512 `maskable` with a safe zone, a `monochrome` icon, and a 180 px `apple-touch-icon`. Generate them with `@vite-pwa/assets-generator` from the existing app icon.
- `screenshots`: two narrow (phone) and one wide (desktop), so Chrome shows the richer install sheet.
- `shortcuts`: Add a book, Loans, Search.
- `launch_handler: { client_mode: "focus-existing" }`, so opening it again or tapping a notification reuses the open window. Chrome only; others ignore it.
- `share_target`: GET `/add?text=…&url=…`. The add page looks for an ISBN or an Open Library or Google Books link in what was shared. Android and desktop Chrome only.
- `related_applications` with the Play id `com.karanshah229.lendshelf`.

`index.html` also gets: `viewport-fit=cover`, `apple-mobile-web-app-title`, `apple-mobile-web-app-status-bar-style` = `default` and a link to the manifest.

## Changes to the app

- **Safe areas.** The bottom bar already pads for `safe-area-inset-bottom`. Add top padding for the notch and the status bar in standalone mode, using `@media (display-mode: standalone)`.
- **Standalone details.** Hide links that only make sense in a browser tab, such as "Get the Android app" for iPhone users. Make sure every page has a visible back arrow, because a standalone app has no browser Back button on iPhone.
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
| 3. Install guide | Me → Install app, a dismissible banner, the iPhone Share-sheet guide, hidden when the Play app is installed or already in standalone mode | A new iPhone user can follow it without help | S |
| 4. Push and badge | FCM web, token storage and rules, the second transport in `push.ts`, notification clicks, Badging API | A lend request reaches an installed iPhone app and a desktop Chrome window and opens the right page | M |
| 5. Extras | Shortcuts, share target, screenshots for the install sheet | Long-pressing the icon shows shortcuts; sharing a link from Chrome on Android opens Add | S |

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
