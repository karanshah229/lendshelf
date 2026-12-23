# LendShelf web app plan

LendShelf gets a real web app, built with Vite, React and shadcn/ui on top of a shared `packages/core` taken out of `src/`. The Expo phone app keeps its own React Native UI and uses the same core, so the rules, hooks and stores exist once.

Status (2026-12-22): phases 0 to 5 are done. The web app is live on dev (https://lendshelf-dev-app.web.app) and prod (https://lendshelf.web.app; the first address, https://lendshelf-app.web.app, was deleted on 23 Dec 2026). Phase 6, web push, is still to do. Where the build differed from this plan:

- **Pages, not dialogs, for Add, Lend, Review and Pick a copy.** They are full pages inside the shell, so they can be linked and reloaded.
- **Colour tokens are copied, not shared.** `apps/web/src/index.css` repeats the phone app's tokens (NativeWind's CSS pipeline can't import a shared file); the web's light-mode green is darker so white badge text reaches 4.5:1.
- **The core's paths have no `src/`.** Imports read `@lendshelf/core/features/...`; the Expo app resolves them through tsconfig paths, so Metro keeps picking `.native.ts` files. Related pages: [ARCHITECTURE.md](../overview/ARCHITECTURE.md), [CORE-LOGIC.md](../overview/CORE-LOGIC.md), [DECISIONS.md](../../DECISIONS.md).

## 1. Why this approach

The current web build is React Native Web: phone screens in a browser. It works for development but won't feel like a web app on a desktop. A separate web UI costs one more set of screens, but the expensive part, the logic, is already mostly free of React Native.

| Fact from the code | What it means |
|---|---|
| Loan state machine, expiry, contact matching and sharing run in `functions/src` and `firestore.rules` | The web app gets the same rules without copying them |
| 99 of 122 logic files in `src/features`, `src/lib`, `src/stores` and `src/hooks` import nothing from React Native or Expo | Most of the core is a file move, not a rewrite |
| `src/lib/firebase` already has `index.ts` (Firebase JS SDK) and `index.native.ts` (React Native Firebase) behind one surface | The web Firebase client, including phone sign-in with reCAPTCHA, already exists |
| About 19.5k of 30.5k lines in `src/` are `.tsx` screens and components | That is the part the web app builds again, with web patterns |

## 2. Target layout

```mermaid
flowchart TD
    MOB["Phone app (repo root)<br/>Expo, React Native UI"]
    WEB["apps/web<br/>Vite, React, shadcn/ui"]
    CORE["packages/core<br/>rules, hooks, stores, Firebase surface"]
    FB["Firebase<br/>Functions, Firestore rules, Storage"]
    MOB --> CORE
    WEB --> CORE
    CORE --> FB
```

```text
lendshelf/
├─ package.json          # Expo app + "workspaces": ["packages/*", "apps/*"]
├─ src/                  # Expo screens and native-only code (what's left after the move)
├─ packages/core/        # @lendshelf/core, TypeScript source, no build step
│  └─ src/{features,hooks,stores,lib,firebase,platform}
├─ apps/web/             # @lendshelf/web, Vite app
├─ functions/            # unchanged, still its own package
└─ hosting/public/       # unchanged static pages (privacy, delete account)
```

**Decision: the Expo app stays at the repo root for now.** Moving it into `apps/mobile` would also move `app.config.ts`, `eas.json`, the config plugins, the Maestro flows and every script path, right after the first Play release and the switch to EAS Update. Nothing in this plan needs that move. It can happen later as its own change.

**Decision: `@lendshelf/core` ships TypeScript source, not a build.** Metro, Vite, Jest and `tsc` all read `.ts` from a workspace package, so there's no watch step or `dist` to keep in sync. Its `package.json` `exports` maps `./*` to `./src/*.ts`.

## 3. What moves into core

### 3.1 Moves as is

The 99 platform-free files move with their tests. Imports inside core switch from `@/…` to relative paths, so core doesn't depend on any app's path alias. The app updates its imports to `@lendshelf/core/…` with one codemod.

This includes the shared types (`src/types/model.ts`), the loan helpers (`needs-you.ts`, `stale.ts`), the Firestore hooks (`use-loans`, `use-items`, `use-links`, `use-reviews`, `use-shelves`, `use-watches`, `use-work`, `use-readings`, `use-auth`, `use-firestore`), `api.ts`, `dates.ts`, `errors.ts`, `export.ts`, `phone.ts`, `search.ts`, `status-text.ts`, `sync-contacts.ts`, `whatsapp.ts` and the Zustand stores.

The `hooks/index.ts` barrel splits in two: core's barrel leaves out `useApplyTheme` and `useColorScheme`, which stay with the Expo app.

### 3.2 The 23 files that touch React Native or Expo

Core gets one small `platform` module that each app fills in at startup. Code that is native by nature stays in the Expo app.

| File | Uses | Plan |
|---|---|---|
| `lib/firebase/index.ts`, `index.native.ts`, `types.ts`, `surface-check.ts` | Firebase JS SDK / React Native Firebase | Move to `core/firebase`. Export with a `react-native` condition pointing at `index.native.ts` and a default pointing at `index.ts`. Check that Metro picks the condition; if not, keep `index.native.ts` in the Expo app and alias it there |
| `lib/firebase/config.ts` | `expo-constants` | Core reads the config from `platform.firebaseConfig`. The Expo app fills it from `expo-constants`, the web app from Vite env (`import.meta.env`) |
| `stores/storage.ts` | AsyncStorage | Core uses `platform.storage` (same shape as Zustand's `StateStorage`). Expo passes AsyncStorage, web passes `localStorage`. `rehydrateOnOtherTabWrites` stays as is |
| `features/loans/messages.ts`, `features/shared/whatsapp-open.ts` | `Linking.openURL` | `platform.openUrl(url)` |
| `features/invite/share-invite.ts`, `.web.ts` | `Share` | `platform.share({ text, url })`; web uses `navigator.share` with copy-to-clipboard as fallback |
| `features/push-ask/ask.ts` | `Platform.OS` | `platform.os` |
| `features/discover/open-browse-list.ts`, `features/search/search-focus.ts` | `router` | `platform.navigate(path)` |
| `features/tour/tour.ts`, `stores/session.ts`, `lib/notification-routes.ts` | `Href` type only | Core defines `AppPath` (a string path). Web URLs match the mobile routes, so the same paths work on both |
| `lib/toast.ts` | `sonner-native`, icons | Stays per app. Core calls `platform.toast` |
| `features/contacts/use-auto-resync.ts` | `AppState`, `Linking` | Stays in the Expo app (native-only re-sync) |
| `features/export/share.ts` | `expo-file-system`, `expo-sharing` | Stays in the Expo app. Web saves the export as a file download |
| `lib/contacts.ts`, `.web.ts` | `expo-contacts`, `expo-localization` | Stays per app. Core keeps `sync-contacts.ts`, which only needs a list of numbers |
| `lib/push.ts`, `.web.ts` | `expo-notifications`, `expo-device` | Stays per app |
| `hooks/use-notification-routing.ts`, `.web.ts`, `hooks/use-pending-href.ts` | `expo-notifications`, `expo-linking` | Stay in the Expo app |
| `hooks/use-color-scheme.ts`, `lib/theme.ts`, `lib/a11y.ts` | NativeWind, navigation theme, `AccessibilityInfo` | Stay in the Expo app. Web uses CSS media queries |

**Load order.** The stores create their persisted storage, and Firebase starts, when their modules load. Each app's entry file must therefore import its `platform` setup before anything from core. A test in each app checks that `platform` is set before the first core import.

## 4. The web app

### 4.1 Stack

| Part | Choice | Why |
|---|---|---|
| Build | Vite | Fast, static output, nothing to run on a server |
| Routing | React Router (data router) | Every page is behind sign-in and reads Firestore live, so server rendering adds nothing. Next.js only becomes worth it for public, indexable pages later, such as a shared shelf |
| UI | shadcn/ui on Tailwind v4 | The phone app's `@rn-primitives` components follow the shadcn API, so names and variants carry over |
| Data | `@lendshelf/core` hooks + Firebase JS SDK | Same queries, listeners and callables as the phone app |
| Icons | `lucide-react` | Same icon set as `lucide-react-native` |

Tailwind: NativeWind needs Tailwind 3, and the web app wants 4. npm workspaces install the web app's copy under `apps/web/node_modules`. Colors and radii move to a shared tokens file in core that both Tailwind configs read, so the two apps don't drift.

### 4.2 Pages

URLs match the Expo routes, so notification links, pending links and shared links work on both.

| Expo route | Web URL | Desktop layout |
|---|---|---|
| `(tabs)/index` | `/` | Home, with Needs you first |
| `(tabs)/search` | `/search` | Search box in the top bar too, opened with `/` |
| `(tabs)/my-books` | `/my-books` | Grid of covers with filters |
| `(tabs)/loans` | `/loans` | Table with status filters |
| `(tabs)/me` | `/me` | Settings |
| `add`, `pick-copy` | `/add`, `/pick-copy` | Dialog over the current page |
| `book/[workId]`, `copy/[itemId]`, `person/[uid]`, `loan/[loanId]` | same paths | Detail pages; wide screens put actions in a side column |
| `lend/[itemId]`, `review/[workId]` | same paths | Dialogs |
| `loan-history`, `reading`, `shelves`, `wishlist`, `browse/[list]` | same paths | Full lists with search and filters |
| `contacts`, `(auth)/phone`, `(auth)/code`, `(onboarding)/name` | same paths | Centered single column |
| `privacy` | `/privacy` | Static page |

Navigation is a left sidebar on wide screens (the five tabs plus a Needs you count) and a bottom bar below 768 px. Tab pages stay headed summaries with See all links to full pages, as in the phone app. Bottom sheets become dialogs, and lists get hover states, keyboard focus and real links that can open in a new tab.

### 4.3 Things the browser does differently

| Feature | Phone | Web plan |
|---|---|---|
| Phone sign-in | React Native Firebase | Already works with invisible reCAPTCHA in `lib/firebase/index.ts`. Add the web domain to Firebase Auth's authorized domains, and set an SMS region policy that allows only the countries LendShelf serves, to limit SMS fraud |
| Contacts | Address book | Manual list (already in `contacts.web.ts`), plus the Contact Picker API where the browser has it (Chrome on Android). The links a user synced from their phone already work on the web, because they live in Firestore |
| ISBN scan | `expo-camera` | `BarcodeDetector` where available, with a small JS scanner as fallback. Typing the ISBN always works |
| Cover photo | Image picker | File input with camera capture on mobile browsers; same Storage path and type checks |
| WhatsApp | `wa.me` link | Same link in a new tab |
| Export | File + share sheet | File download |
| Push | Expo push service | Not in web v1. Needs you shows a count in the tab title instead. Web push needs FCM tokens next to Expo tokens in `functions/src/lib/push.ts`, which today only accepts Expo tokens, so it's a later phase |

## 5. Hosting and environments

- **A second Hosting site per project.** The current site (`hosting/public`: privacy and delete-account pages, linked from the Play listing) stays as it is. `firebase.json` turns `hosting` into two targets: `site` (today's pages) and `app` (`apps/web/dist`, every path rewritten to `/index.html`).
- **Caching.** Hashed assets get `max-age=31536000, immutable`, and `index.html` gets `no-cache`, so a deploy takes effect on the next load.
- **Config.** The web build reads the same git-ignored `firebase-config/<env>/` as the phone app, through `APP_ENV` (`dev` by default, `prod` only when named).
- **Scripts.** `web:dev`, `web:build`, `deploy:dev:web` and `deploy:prod:web` join the existing scripts. As with the backend, dev deploys need no approval and prod deploys do.

## 6. Testing

| Layer | Tool | Notes |
|---|---|---|
| Core | Jest, as today | Moved tests keep their runner; Jest `roots` adds `packages/core/src`. The test count must match before and after the move |
| Phone app | Jest + jest-expo, Maestro | Unchanged |
| Web app | Vitest + Testing Library | Components and pages |
| Web end-to-end and accessibility | Playwright + axe | Reuse the approach in `scripts/a11y-web.mjs`, which today checks the React Native Web build, and its test sign-in switch |
| Functions and rules | Vitest + emulators | Unchanged |

## 7. Phases

```mermaid
flowchart LR
    P0["0. Workspaces"] --> P1["1. Extract core"]
    P1 --> P2["2. Web shell"]
    P2 --> P3["3. Read pages"]
    P3 --> P4["4. Write flows"]
    P4 --> P5["5. Launch on dev, then prod"]
    P5 -.-> P6["6. Web push (later)"]
```

| Phase | Work | Done when | Size |
|---|---|---|---|
| 0. Workspaces | Add `workspaces` to the root `package.json`; create `packages/core` and `apps/web` skeletons; keep Metro's `blockList` off `packages/` | `npm install`, `typecheck`, `lint`, `test` and `dev:web` all pass with no app changes | S |
| 1. Extract core | Add `platform`; move the 99 files and their tests; adapt the files in 3.2; codemod the app's imports | Same checks pass with the same test count; the Expo app behaves the same on the React Native Web build. A dev-channel EAS Update and a phone check follow, with the owner's OK | M |
| 2. Web shell | Vite app, Tailwind + shadcn, tokens, `platform` for web, sign-in, onboarding, layout, routing, error and empty states | Sign in on `lendshelf-dev` and see an empty Home on desktop and phone widths | M |
| 3. Read pages | Home, My books, Search, book, copy, person, Loans, Loan history, Wishlist, Reading, Shelves, Me | Each page shows the same data as the phone app for the same account; axe passes | L |
| 4. Write flows | Add a book, ask, accept or decline, lend, pick up, return, reviews, shelves, contacts list, export, sign out, delete account | Every flow in [USER-FLOWS.md](../overview/USER-FLOWS.md) works on the web, apart from the phone-only parts in 4.3; Playwright covers the main loan flow | L |
| 5. Launch | Hosting target, cache headers, authorized domain, SMS region policy, deploy scripts; retire the React Native Web build once nothing needs it | Live on dev; prod after the owner's OK | S |
| 6. Web push | FCM web tokens, a service worker, and a second transport in `functions/src/lib/push.ts` | Pushes reach a signed-in browser | M |

Phase 1 is the only change to the phone app, and it changes JavaScript only. The runtime version follows the app version (`appVersion` policy), so it ships through EAS Update without a new build.

## 8. Risks and open questions

| Item | Risk or question | Plan |
|---|---|---|
| Metro and package `exports` | Metro may not apply `.native.ts` or the `react-native` condition to workspace exports | Check in phase 0 with the Firebase module first; fall back to an alias in `metro.config.js` |
| Load order | A core store loading before `platform` is set would read storage too early | Entry files import setup first; a test checks it |
| Two Tailwind versions | Hoisting could give NativeWind the wrong Tailwind | Keep Tailwind 4 local to `apps/web`; check with `npm ls tailwindcss` |
| SMS cost on the web | Public sign-in pages attract SMS pumping | SMS region policy before launch; App Check on callables later |
| Web address | Which domain or Firebase Hosting subdomain does the app use? | Owner to decide before phase 5 |
| Web push | Needed in v1, or later? | Planned as phase 6 |
| React Native Web build | Keep it after the web app reaches parity? | Plan says retire it in phase 5, along with `react-native-web` and the `.web.ts` files only it uses |
