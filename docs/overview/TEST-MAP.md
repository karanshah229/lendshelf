# Test map

LendShelf has five automated layers: Jest unit tests for the app's pure logic, Vitest unit tests for the backend, Vitest rules tests and Vitest integration tests that run against a private, throwaway Firebase emulator, and Maestro UI flows that drive the release app on an Android phone against `lendshelf-dev` ([maestro/README.md](../../maestro/README.md)). The Maestro flows cover every flow F1 to F16 and the single-phone parts of the two-phone scenarios, switching between dev test accounts on one phone; what they leave out (push, system prompts, WhatsApp, the camera, anything that needs the date to change, two phones at once) and everything before them was tested by hand, recorded in [docs/ux/QA-V1.1.md](../ux/QA-V1.1.md), [docs/ux/QA-ANDROID.md](../ux/QA-ANDROID.md) and the two-phone scenarios in [docs/ux/MULTI-DEVICE-TESTS.md](../ux/MULTI-DEVICE-TESTS.md). This page says how to run the tests, maps each flow (F1 to F16, see [USER-FLOWS.md](USER-FLOWS.md)) to the tests that cover it, and lists what has never been tested.

Related: [FEATURE-MAP.md](FEATURE-MAP.md) (one row per feature), [ARCHITECTURE.md](ARCHITECTURE.md), [CORE-LOGIC.md](CORE-LOGIC.md).

## How testing works

```mermaid
flowchart LR
    subgraph App["App (repo root)"]
        TC["npm run typecheck<br/>tsc --noEmit"]
        LI["npm run lint<br/>expo lint"]
        JE["npm test<br/>Jest, jest-expo preset<br/>src/**/__tests__"]
    end
    subgraph Backend["functions/"]
        BU["build (tsc)"] --> UN["unit<br/>Vitest, no emulator"]
        UN --> EMU["emulators:exec<br/>firebase.test.json<br/>--project demo-lendshelf"]
        EMU --> RU["rules<br/>Firestore + Storage rules"]
        RU --> IN["integration<br/>callables, triggers, daily job"]
    end
    subgraph Device["Android phone over ADB"]
        E2E["npm run e2e<br/>Maestro flows in maestro/flows<br/>release APK, lendshelf-dev"]
    end
    MAN["Manual QA<br/>web dev build, Android phones,<br/>lendshelf-dev"]
```

| Command | What it runs | Needs | Touches dev or prod? |
|---|---|---|---|
| `npm run typecheck` | `tsc --noEmit` over the app | Node 22 | No |
| `npm run lint` | `expo lint` (ESLint) | Node 22 | No |
| `npm test` | Jest with the `jest-expo` preset, roots `src/`; pure-logic tests in `src/**/__tests__` | Node 22 | No |
| `npm --prefix functions test` | Builds the functions, runs the unit tests, then starts the emulator and runs the rules tests and the integration tests | Node 22, Java 21+ | No |
| `npm --prefix functions run test:unit` | Backend unit tests only ([vitest.unit.config.mts](../../functions/vitest.unit.config.mts)) | Node 22 | No |
| `npm --prefix functions run test:rules` | Rules tests only, emulator with Firestore and Storage | Java 21+ | No |
| `npm --prefix functions run test:integration` | Build, then integration tests, emulator with Auth, Firestore, Functions and Storage | Java 21+ | No |
| `npm run e2e -- --device <serial>` | The 16 Maestro flows in [maestro/flows](../../maestro/flows) on a connected Android phone, then signs Ravi back in. One flow: add its path; a group: `--include-tags loans` | Maestro CLI, Java 17+, ADB, the release APK installed, sign-in codes (`CODE_1` … `CODE_5` or `firebase-config/TEST-NUMBERS.md`) | **Dev**: signs in as Asha, Ravi, Meera and a throwaway 04 (created and deleted); every change, loan and copy it makes is undone or closed in the same flow |

**The test emulator.** [firebase.test.json](../../firebase.test.json) starts a private Firebase emulator under the project id `demo-lendshelf`, on shifted ports (hub 14400, Auth 19099, Firestore 18080, Functions 15001, Storage 19199) with no UI, so it can't collide with anything else. A `demo-` project never reaches real Google services. The app itself has no emulator mode: it always talks to `lendshelf-dev` or `lendshelf-prod`. [functions/scripts/firebase.mjs](../../functions/scripts/firebase.mjs) finds a Java 21+ runtime (`JAVA_HOME`, `PATH`, Android Studio's JBR, common JDK folders or `LENDSHELF_JAVA_HOME`).

**How each layer works**

- **App unit tests** cover pure modules only: view models such as [loan-view.ts](../../packages/core/features/loans/loan-view.ts) and [needs-you.ts](../../packages/core/features/loans/needs-you.ts), copy builders, date and phone helpers, stores. No component is rendered and Firebase is not loaded.
- **Backend unit tests** cover pure helpers in [functions/src/lib](../../functions/src/lib) with fixture catalogue responses in [functions/test/fixtures](../../functions/test/fixtures) (no network).
- **Rules tests** use `@firebase/rules-unit-testing` against [firestore.rules](../../firestore.rules) and [storage.rules](../../storage.rules), including the exact list queries the app runs.
- **Integration tests** sign in test users through the Auth emulator and call the real callables with the Firebase JS SDK (`httpsCallable`), so triggers run too. Pushes are not sent: in a `demo-` project `sendPush` writes each one to the `_testPushes` collection, which the tests read ([helpers.ts](../../functions/test/integration/helpers.ts)). The daily job is called directly as `runDailyMaintenance`. Files run one at a time (`fileParallelism: false`).
- **Maestro UI flows** tap through the installed release app by visible text and screen-reader labels ([maestro/README.md](../../maestro/README.md)). Two-person flows run on one phone: each person's turn starts with an `as-<user>` subflow that signs out and in as that dev account. Every flow undoes what it changes (loans end declined, cancelled, not collected or returned; added copies, collections, reviews, wishlist entries, reading marks, the pickup note and the theme are put back), and relies on a little existing dev data listed in the README. The long dialog label is checked by width (tuned for the Pixel 6a), because a clipped label still reports its full text. Full run on 2026-11-28 on the Pixel 6a (CLI 2.12.1): see Latest results.
- **There is no CI.** The repository has no `.github` workflow; the checks are run by hand.

### Accessibility audits

Two repeatable audits; neither needs anyone to judge results while it runs. Reports go to the git-ignored `a11y-report/` folder.

| Command | Engine | Covers | Needs |
|---|---|---|---|
| `npm run a11y:android` | Google Accessibility Test Framework, the checks behind the Accessibility Scanner app (preset LATEST: touch target size, labels, text and image contrast, duplicate labels, editable fields, and more) | Every screen the Maestro flows reach: it runs `npm run e2e` with the audit on. `--manual` audits while you use the app; a flow file or `--include-tags` narrows it | An APK built after `LENDSHELF_A11Y_AUDIT=1 APP_ENV=dev npx expo prebuild -p android --no-install` (see [plugins/with-a11y-audit.js](../../plugins/with-a11y-audit.js); keep `android/local.properties`). The audit stays off until the script sets `debug.lendshelf.a11y=1`. Store builds never include it |
| `npm run a11y:web` | axe-core, WCAG 2.1 A and AA rules | Sign-in screens, every tab, the main secondary screens, a Book page from search, a Copy on it and its owner's Person page, the Edit profile and Delete account dialogs, every step of the feature tour | `npm run dev:web` running; the Chrome on this computer. The script flags its browser so a dev build on localhost skips reCAPTCHA for the test numbers (Firebase `appVerificationDisabledForTesting`); real numbers and other hosts are unaffected |

Both exit with 1 on any error-level finding, so they can gate a release. Both scripts, and `npm run e2e`, take the shared phone lock `../.phone-lock` first ([scripts/phone-lock.mjs](../../scripts/phone-lock.mjs)).

### Latest results

Run on 2026-11-27 for this document, on a clean working tree at `de15c0b`.

| Check | Result | Earlier reported (QA-V1.1, after fixes) |
|---|---|---|
| `npm run typecheck` | exit 0 | exit 0 |
| `npm run lint` | exit 0 | exit 0 |
| `npm test` | 44 suites, 424 tests passed | 40 suites, 387 tests |
| Backend unit | 5 files, 96 tests passed | 92 |
| Backend rules | 2 files, 46 tests passed | 46 |
| Backend integration | 6 files, 45 tests passed | 44 |

Re-run on 2026-11-28 after the reading feature (F16): `npm test` 45 suites, 439 tests; backend unit 99, rules 53, integration 45; typecheck and lint exit 0. The per-file tables below are from 27 Nov apart from the reading rows.

Re-run on 2026-11-28 after the reversed-typing fix: `npm test` 46 suites, 459 tests (the stretched-button regex tests and shown-value are new); typecheck and lint exit 0.

Re-run on 2026-11-29 after the Search tab and the WCAG 2.1 AA fixes: `npm test` 47 suites, 467 tests (contrast is new); typecheck and lint exit 0.

Re-run on 2026-12-01 after the Home redesign and the Browse tab: `npm test` 47 suites, 469 tests; typecheck and lint exit 0; `npm run a11y:web` 0 violations on 22 screens.

Re-run on 2026-12-01 after the Lend screen Got it back (G13): `npm test` 48 suites, 471 tests (lent-out is new); typecheck and lint exit 0. The Lend screen for a copy that is out was checked on web with Playwright (Got it back, then lend again) and axe (WCAG 2.1 A and AA): 0 violations.

Re-run on 2026-12-01 on feat/batch-1 (Home redesign plus the viewer Edition card, Nudge, Lend screen Got it back and the wishlist prompt on add): `npm test` 49 suites, 482 tests; typecheck and lint exit 0.

Re-run on 2026-12-02 on feat/no-due-date (lend with no due date, DECISIONS #12a), rebased on main: `npm test` 53 suites, 526 tests; backend unit 103, rules 53, integration 47; typecheck and lint exit 0 in the app and `functions/`. Web check the same day (react-native-web, headless Chrome, against `lendshelf-dev` after a functions deploy): lend in person with No due date, set a date and remove it, Got it back; accept a request with No due date, the borrower's loan screen, close as not collected. axe WCAG 2.1 AA found 0 violations on the Lend screen with the No due date chip, the loan screen with no date (owner and borrower), the change sheet with Remove due date and the accept sheet. It found one bug, fixed: after a date was set and removed on a loan lent without one, the timeline said "Lent to E2E (due 9 Dec)"; `updateDueDate` now records `firstDueDate: null` on the first change of such a loan. On the phone the same day, `loans-no-due-date` failed once (the loan screen's row was not found while the Remove due date sheet was still closing) and then passed twice: once as it was, once after the flow learned to wait for the sheet to close.

Maestro, 2026-12-02, Pixel 6a, release APK with the audit on, against `lendshelf-dev`, at `1913ce3` (before no due date): `npm run a11y:android` ran the 15 flows then in the suite, and all 15 passed in 2h 10m. Longest flows: Loans - lend and return 19m 52s, Loans - requests 18m 31s, Loans - competing requests 17m 49s. The Google Accessibility Test Framework found 0 errors and 45 warnings. The warnings are duplicate labels (tab bar, repeated row buttons), status pills under 48 dp inside rows that are themselves the touch target, the "checked" word in the contacts rows, and contrast estimates on disabled buttons and on screens caught mid-transition. On top of that run: `npm test` 53 suites, 526 tests, typecheck and lint exit 0 after merging no due date. `npm run a11y:web` at `a152bd0` (with no due date and the new tour text): 0 violations on 34 screens, all six tour steps included.

Maestro, 2026-11-28, Pixel 6a (Android 17), Maestro CLI 2.12.1, release APK against `lendshelf-dev`: the full `npm run e2e` run took 82 minutes (13 flows, 81 min, plus signing Ravi back in). 12 flows passed. Reviews failed only because it expected Meera to have no reviews of Atomic Habits, and dev has one of hers. The check was fixed and Reviews passed when run again on its own. Longest flows: Loans - lend and return 13m 44s, Loans - requests 12m 37s, Loans - competing requests 12m 24s.

## Test inventory

Counts are tests per file as reported by the runners (Jest and Vitest JSON output), so `it.each` rows are counted individually.

### App (Jest), 424 tests

| File | Tests | Covers | Flows |
|---|---|---|---|
| [pressable-label.test.ts](../../src/components/ui/__tests__/pressable-label.test.ts) | 27 | Button labels pass touches through (Android dead-zone bug); lone labels fill stretched buttons; stretched-button classes | F3, F4, F8, F9 |
| [contrast.test.ts](../../src/lib/__tests__/contrast.test.ts) | 8 | Theme colours from global.css meet WCAG contrast: text 4.5:1, field outlines 3:1, red text and white on red; native theme matches | All |
| [shown-value.test.ts](../../src/components/ui/__tests__/shown-value.test.ts) | 6 | Text fields in dialogs keep typed characters in order (Android reversed-typing bug) | F3, F4, F7, F9, F13 |
| [catalogue.test.ts](../../packages/core/features/__tests__/catalogue.test.ts) | 5 | Catalogue search URL, parsing, search | F2 |
| [circle-copies.test.ts](../../packages/core/features/__tests__/circle-copies.test.ts) | 5 | Ranking copies on the Book page, borrowed by me | F2 |
| [copy-actions.test.ts](../../packages/core/features/__tests__/copy-actions.test.ts) | 11 | Copy page state for owner, viewer, borrower; loan fallback | F2, F3, F9 |
| [browse-list.test.ts](../../packages/core/features/discover/__tests__/browse-list.test.ts) | 14 | Browse list pages: route param check, titles, count line, owner chips, search and chip filters (cover lists and Popular), the See all rule | F2 |
| [feed-and-book.test.ts](../../packages/core/features/__tests__/feed-and-book.test.ts) | 12 | New this week (by person and as one list), Available, Popular, merged editions, wishlist matches, Main shelf, "Is it one of these?" | F2, F8, F9, F11 |
| [short-names.test.ts](../../packages/core/features/__tests__/short-names.test.ts) | 7 | Short names never collide | F2 to F7, F13 |
| [small-helpers.test.ts](../../packages/core/features/__tests__/small-helpers.test.ts) | 16 | Edition (ISBN for the owner only), descriptions, Popular, group by collection, review logic, people, wishlist availability | F2, F10, F11 |
| [add-helpers.test.ts](../../packages/core/features/add/__tests__/add-helpers.test.ts) | 8 | Open Library search parsing, candidates, manual entry | F8 |
| [isbn.test.ts](../../packages/core/features/add/__tests__/isbn.test.ts) | 8 | ISBN validation, barcode reading, formatting | F8 |
| [leave.test.ts](../../packages/core/features/add/__tests__/leave.test.ts) | 5 | Back in Add books (discard confirm) | F8 |
| [save.test.ts](../../packages/core/features/add/__tests__/save.test.ts) | 6 | 19-copy batches, cover content types | F8 |
| [scan-queue.test.ts](../../packages/core/features/add/__tests__/scan-queue.test.ts) | 7 | Scan queue reducer and summary | F8 |
| [resync.test.ts](../../packages/core/features/contacts/__tests__/resync.test.ts) | 9 | Automatic re-sync rules, skipped removals | F13 |
| [assemble.test.ts](../../packages/core/features/export/__tests__/assemble.test.ts) | 7 | Export assembly | F14 |
| [first-run.test.ts](../../packages/core/features/first-run/__tests__/first-run.test.ts) | 15 | The three new-user cases, result copy, setup card, empty states, Me contacts row | F1 |
| [home.test.ts](../../packages/core/features/home/__tests__/home.test.ts) | 9 | Home Needs-you slice (1 card), the summary line under it, status text, setup card | F1, F5, F6 |
| [invite-text.test.ts](../../packages/core/features/invite/__tests__/invite-text.test.ts) | 5 | Invite message | F1, F13 |
| [lend.test.ts](../../packages/core/features/lend/__tests__/lend.test.ts) | 15 | Lend due presets and the No due date chip, calendar, borrower options, lent message | F7 |
| [lent-out.test.ts](../../packages/core/features/lend/__tests__/lent-out.test.ts) | 4 | Lend screen copy for a copy that is out ("Already with `<name>`", says it's back, loading) | F7 |
| [filter.test.ts](../../packages/core/features/library/__tests__/filter.test.ts) | 6 | My books filters, counts, owner status | F9 |
| [buckets.test.ts](../../packages/core/features/loans/__tests__/buckets.test.ts) | 16 | Loans ledger, history filter, row lines, expiry labels | F3 to F7 |
| [history.test.ts](../../packages/core/features/loans/__tests__/history.test.ts) | 5 | Loan history chip counts, search by title or person, month groups | F3 to F7 |
| [due-dates.test.ts](../../packages/core/features/loans/__tests__/due-dates.test.ts) | 19 | Accept and extend chips, No due date / Remove due date choices and wire fields, clamping, hints | F4, F5 |
| [loan-view.test.ts](../../packages/core/features/loans/__tests__/loan-view.test.ts) | 32 | Loan phases, owner and borrower banners and actions, timeline (incl. due date set or removed), loans with no due date, QA fixes | F3 to F7, F15 |
| [messages.test.ts](../../packages/core/features/loans/__tests__/messages.test.ts) | 5 | WhatsApp loan texts (incl. no due date), copy picker | F4 to F7 |
| [needs-you.test.ts](../../packages/core/features/loans/__tests__/needs-you.test.ts) | 15 | Pick-up window, Needs-you cards, order, expiry | F4 to F6 |
| [requests.test.ts](../../packages/core/features/loans/__tests__/requests.test.ts) | 19 | Decline reasons, back around, competing requests, R14, retries | F3, F4, F7 |
| [stale.test.ts](../../packages/core/features/loans/__tests__/stale.test.ts) | 6 | Stale actions | F4, F5 |
| [delete-confirmation.test.ts](../../packages/core/features/me/__tests__/delete-confirmation.test.ts) | 1 | Type DELETE | F15 |
| [delete-precheck.test.ts](../../packages/core/features/me/__tests__/delete-precheck.test.ts) | 2 | Delete pre-check | F15 |
| [decision.test.ts](../../packages/core/features/push-ask/__tests__/decision.test.ts) | 6 | Notification pre-prompt decision | F12 |
| [logic.test.ts](../../packages/core/features/shelves/__tests__/logic.test.ts) | 6 | Collection order and names | F9 |
| [pending-requests.test.ts](../../packages/core/features/shelves/__tests__/pending-requests.test.ts) | 10 | Pending requests on hide, private, Not lending; sheet text | F9 |
| [a11y.test.ts](../../src/lib/__tests__/a11y.test.ts) | 8 | Screen-reader labels | all |
| [dates.test.ts](../../packages/core/lib/__tests__/dates.test.ts) | 14 | Date formatting, due state, labels | F5, F6 |
| [errors.test.ts](../../packages/core/lib/__tests__/errors.test.ts) | 5 | Plain-word errors, catalogue outage | F1, F3 to F8 |
| [export.test.ts](../../packages/core/lib/__tests__/export.test.ts) | 17 | CSV and JSON export | F14 |
| [model.test.ts](../../packages/core/lib/__tests__/model.test.ts) | 11 | Model helpers, push routing, defensive reads | F2, F12 |
| [phone.test.ts](../../packages/core/lib/__tests__/phone.test.ts) | 25 | Phone normalisation | F1, F7, F13 |
| [push-permission.test.ts](../../packages/core/lib/__tests__/push-permission.test.ts) | 6 | Android 13+ permission mapping | F12 |
| [search-books.test.ts](../../packages/core/lib/__tests__/search-books.test.ts) | 10 | Book grouping, catalogue ranking, likely matches | F2, F8 |
| [search.test.ts](../../packages/core/lib/__tests__/search.test.ts) | 11 | Text normalising, circle search | F2 |
| [status-text.test.ts](../../packages/core/lib/__tests__/status-text.test.ts) | 3 | Status badge text | F2, F9 |
| [whatsapp.test.ts](../../packages/core/lib/__tests__/whatsapp.test.ts) | 11 | wa.me links, greetings, the add-books nudge | F2 to F7 |
| [contacts.test.ts](../../packages/core/stores/__tests__/contacts.test.ts) | 8 | Contacts onboarding flag, state merge | F1, F13 |
| [reading.test.ts](../../packages/core/features/reading/__tests__/reading.test.ts) | 11 | Reading now and Read list order, the 5-book cap, re-reads, Stop reading, unconfirmed server dates, labels, the share flag, what the circle is reading | F16 |
| [session.test.ts](../../packages/core/stores/__tests__/session.test.ts) | 8 | Session during deletion, pending deep link, guard redirect | F1, F12, F15 |

### Backend unit (Vitest), 96 tests

| File | Tests | Covers | Flows |
|---|---|---|---|
| [books.test.ts](../../functions/test/unit/books.test.ts) | 32 | Catalogue parsers, Open Library and Google Books fetchers, `resolveBook`, ISBN belongs to the work, timeouts | F8 |
| [helpers.test.ts](../../functions/test/unit/helpers.test.ts) | 24 | Phone normalising, ISBN, `sharedWithContacts`, document ids | F1, F8, F9 |
| [infra.test.ts](../../functions/test/unit/infra.test.ts) | 5 | Rolling quota window, tracked bulk writer | F13, F15 |
| [loans.test.ts](../../functions/test/unit/loans.test.ts) | 22 | Loan state machine, actors, due dates (incl. `noDueDate` vs a missing date), expiry, reminder days (none without a date), push texts | F3 to F6 |
| [push.test.ts](../../functions/test/unit/push.test.ts) | 17 | Push building, sender, Expo transport, texts, token list | F12 |

### Backend rules (Vitest + emulator), 46 tests

| File | Tests | Covers | Flows |
|---|---|---|---|
| [firestore.rules.test.ts](../../functions/test/rules/firestore.rules.test.ts) | 43 | The app's list queries; `users`, `profiles`, backend-only collections, `works`, `shelves`, `items` (validation, batch sizes, cover URLs, authors), timestamps, `rateLimits`, `reviews`, `readings` (who can see, the share switch, validation, finish and re-read), `watches` | F2, F3 to F7 (loans backend-only), F8, F9, F10, F11, F12, F13 |
| [storage.rules.test.ts](../../functions/test/rules/storage.rules.test.ts) | 3 | `covers/{uid}`: read, owner-only upload up to 5 MB images, delete | F8 |

### Backend integration (Vitest + emulator), 45 tests

| File | Tests | Covers | Flows |
|---|---|---|---|
| [account.test.ts](../../functions/test/integration/account.test.ts) | 5 | `onUserCreated` bootstrap, `completeProfile` create, update and fallback, input checks, sign-in required | F1, F13 |
| [contacts-books-shelves.test.ts](../../functions/test/integration/contacts-books-shelves.test.ts) | 10 | `syncContacts` (matching, removal, shrink guard, input), `resolveBook` via the ISBN index, `setShelfVisibility`, `deleteShelf` | F1, F8, F9, F13 |
| [delete-account.test.ts](../../functions/test/integration/delete-account.test.ts) | 1 | Full `deleteAccount`: `ownerLeft`, `borrowerLeftAt`, one push, everything removed | F15 |
| [devices-quota.test.ts](../../functions/test/integration/devices-quota.test.ts) | 5 | Push token register, move between accounts, 20 newest, unregister; `syncContacts` 20-per-day quota | F12, F13 |
| [loans.test.ts](../../functions/test/integration/loans.test.ts) | 21 | Request → accept → returned → confirm; decline, cancel, expiry on accept; `requestLoan` guards; `recordLoan`; pushes only to people who saved the owner; decline reasons and back-watches; not collected; not back yet and `returnEvents`; due-date push; no due date on lend and accept, then set and removed | F3 to F7, F11 |
| [triggers-maintenance.test.ts](../../functions/test/integration/triggers-maintenance.test.ts) | 5 | Wishlist push on share (and not for hidden or private copies), `dailyMaintenance` expiry and reminders (none for loans with no due date), requests cancelled when a copy is deleted, late delete trigger | F3, F6, F9, F11 |

## Flow to test map

Manual scenario IDs: **S0 to S19** are the two-phone scenarios in [MULTI-DEVICE-TESTS.md](../ux/MULTI-DEVICE-TESTS.md), results in [QA-ANDROID.md](../ux/QA-ANDROID.md) "Two-phone scenarios (2026-11-27)". **V-C1 to V-C14** are the web acceptance checks and **V-B1 to V-B25** the web bugs in [QA-V1.1.md](../ux/QA-V1.1.md) (21 Nov, emulator, since removed). **A-** refers to [QA-ANDROID.md](../ux/QA-ANDROID.md) sections: the first phone run (21 Nov), the Pixel re-test, and the time-based run on dev (27 Nov).

| Flow | App unit tests | Backend unit | Integration | Rules | Manual scenarios | Maestro (device) |
|---|---|---|---|---|---|---|
| F1 Sign in and set up | first-run (15), session (8), contacts store (8), phone (25), errors (5), home (8), invite-text (5) | helpers (phone) | account (5), contacts-books-shelves (syncContacts part) | users, profiles | S0, S15; V-C10; A- coverage "E1 sign-up", "E2 / E2a", "Contacts denied" (Pixel), sign-in speed | sign-out-and-in, new-user-and-delete-account |
| F2 Find a book | feed-and-book (12), browse-list (14), whatsapp (11), circle-copies (5), catalogue (5), search (11), search-books (10), copy-actions (11), small-helpers (16), status-text (3), short-names (7) | none | none | client list queries, items, shelves, works | S0, S8, S14; V-C8, V-C9, V-C13; A- "E3 search / who has it", Pixel fix 6 (hidden copy) | find-a-book, lists-and-history, account-switch |
| F3 Ask to borrow | requests (19), copy-actions (11), whatsapp (11), messages (5), buckets (16), errors (5) | loans (state machine, actors) | loans (happy path, guards, cancel) | loans backend-only | S1, S4, S18; V-B4 (receipt); A- "E4 ask → accept", "Cancel request" (Pixel fix 2) | loans-requests, loans-competing |
| F4 Answer a request | requests (19), needs-you (15), stale (6), due-dates (19), loan-view (32), pressable-label (10) | loans (push texts) | loans (decline reasons, competing requests, expiry on accept) | loans backend-only, watches | S1, S2, S3, S4; V-C2, V-C4, V-B3, V-B7, V-B15; A- "E5 accept", "E5 decline", Pixel fix 5 (keyboard) | loans-requests, loans-competing |
| F5 Pick up, return and confirm | loan-view (32), needs-you (15), buckets (16), history (5), due-dates (19), dates (14) | loans (transitions, due dates) | loans (happy path, not collected, not back yet, due-date push) | loans backend-only | S1, S5, S6, S7, S14; V-C5, V-B1, V-B9, V-B10, V-B11; A- "E6", "Not collected", "Due-date change", Pixel fixes 7 and 8, time-based "End of the 48 h pick-up window" | loans-requests, loans-return, loans-competing, loans-no-due-date (set and remove a date), lists-and-history (Loan history) |
| F6 Overdue and nudges | needs-you (15), home (8), dates (14), whatsapp (11), messages (5) | loans (expiry and reminders, due-soon wording) | triggers-maintenance (daily job), loans (reminders resume after Not back yet) | none | S17; A- time-based run (expiry, due tomorrow, overdue, weekly, Nudge) | long-confirm-label (a loan due today only) |
| F7 Lend in person | lend (15), messages (5), requests (lend warning), phone (25) | helpers (phone) | loans (recordLoan to non-app and app users, privacy of pushes) | loans backend-only | S10, S12; A- "E7", re-check F (onApp) | loans-return, loans-no-due-date (No due date chip), new-user-and-delete-account |
| F8 Add books | add-helpers (8), isbn (8), leave (5), save (6), scan-queue (7), search-books (10), feed-and-book (manual match) | books (32), helpers (ISBN) | contacts-books-shelves (resolveBook) | items create and batch sizes, cover URLs, custom works, storage covers | V-C13, V-B17; A- "E8 add", "E8 scanner", "Cover upload", Pixel fix 3 (Back), Pixel "Camera → live scanner" | library (no camera; the Remove from your wishlist prompt) |
| F9 Manage my library | filter (6), shelves logic (6), pending-requests (10), copy-actions (11), feed-and-book (Main shelf) | helpers (sharedWithContacts) | contacts-books-shelves (shelves), triggers-maintenance (copy deleted) | shelves, items (sharedWithContacts, delete while lent) | S8, S9 (and re-check E); V-C1, V-C12; A- "E9 shelves, private collection, hide with request" | library, loans-requests |
| F10 Reviews | small-helpers (review logic) | none | loans (review prompt push only) | reviews | S13; V-B8; A- "E10 reviews" | reviews, loans-return |
| F11 Wishlist and notify when back | small-helpers (wishlist availability), feed-and-book (wishlistAvailableNow) | none | triggers-maintenance (wishlist push), loans (back-watches, itemBack, availableAgain) | watches | S3, S11, S12; A- "E11 wishlist" | wishlist-ask-button, loans-return, loans-competing, lists-and-history (Wishlist page), library (wishlist prompt), find-a-book (header heart) |
| F12 Notifications | decision (6), push-permission (6), model (routing), session (pending deep link) | push (17), loans (push texts) | devices-quota (tokens), every integration test that reads `_testPushes` | users (pushTokens only) | S18, S19; V-C3 (deep links), V-C11 (not testable on web); A- "E12" (fail, then Pixel fix 1), "Deep links" | profile-and-export (Me row); pre-prompt answered "Not now" in the loan flows |
| F13 Profile, contacts and pickup note | resync (9), contacts store (8), invite-text (5), short-names (7), phone (25) | infra (quota), helpers (phone) | account (completeProfile), contacts-books-shelves (syncContacts, shrink guard), devices-quota (quota) | profiles, links read-only | S0 (guard), S15; V-C10; A- "B1 guard", sync feedback re-check | profile-and-export |
| F14 Export | assemble (7), export (17) | none | none | none | A- "E14 export" | profile-and-export (up to the share sheet) |
| F15 Sign out and delete account | delete-precheck (2), delete-confirmation (1), session (8), loan-view (owner left) | infra (bulk writer) | delete-account (1) | none | S15, S16; V-C6, V-B13, V-B21; A- "E15 delete account" | sign-out-and-in, new-user-and-delete-account |
| F16 Currently reading and Read list | reading (11) | none | delete-account (readings deleted) | readings, profiles.shareReading | none | reading, reviews (friend's view) |

## Gaps

### No automated test at all

| Area | Why it matters |
|---|---|
| Component-level tests (`src/app/**`, `src/features/**/*.tsx`) | No render tests and no component-testing library. Screens are exercised end to end by the Maestro flows on Android only; web screens and error states (offline, catalogue down, sync quota) are not. |
| Data hooks and Firestore adapters ([src/hooks](../../src/hooks), [src/lib/firebase](../../packages/core/firebase), [api.ts](../../packages/core/lib/api.ts)) | The live listeners and the web/native Firebase split are untested; query shapes are covered only indirectly by the rules tests. |
| Navigation and the auth gate as a whole ([_layout.tsx](../../src/app/_layout.tsx)) | Only `appGuardRedirect` and the pending-link store are unit-tested. |
| Client-side multi-step sequences: declining pending requests before hiding or making private, deleting a collection into a private one | Logic for who gets declined is tested; the sequence of calls and what happens if it stops half-way are not. |
| Add books end to end (camera → queue → batches → Firestore) | Pieces are tested; partial batch failure is not handled or tested. |
| Export file sharing ([share.ts](../../src/features/export/share.ts)) | Only the file contents are tested. |
| Real Open Library / Google Books responses | Backend tests use fixtures; the client's catalogue search is tested with stubs. |
| Single-phone gaps in the Maestro flows | The Lend screen's "Already with `<name>`" state only shows when the copy is lent while the screen is open (another phone, or a stale link), so it is covered by unit tests (lent-out) and a web Playwright check. The Person page "Nudge `<name>` on WhatsApp" needs a saved contact who shares no books, which the dev accounts don't have; its text is unit-tested (whatsapp). Choose who with 3+ requesters needs a fourth account. |
| End-to-end beyond the Maestro flows | Not automated: push delivery, system prompts (contacts, notifications, camera), WhatsApp hand-offs (Chrome opens on this phone and the flow comes straight back), camera scanning and cover photos, anything that needs the date to change (expiry, reminders, overdue), Choose who with 3+ requesters, making a collection private or deleting it with pending requests (S9), and two phones acting at once (S4, S14, live updates). Web has no end-to-end suite (no Playwright). The flows run by hand, not in CI, and are tuned to the Pixel 6a. |
| CI | No workflow runs any of the checks automatically. |

### Tested only by hand

| Area | Where | Last result |
|---|---|---|
| Two-person loan flows live on two phones (S1 to S7, S10 to S17) | QA-ANDROID two-phone run | Pass (S9 and S14 partly; S9's bug E fixed and re-checked) |
| One-way visibility and switching accounts on one phone | S0, S15 | Pass; now also automated (Maestro account-switch) |
| Deep links to loans and unknown ids | S18, QA-ANDROID deep links | Pass; an unknown id is now automated (Maestro account-switch) |
| Notification pre-prompt and the OS dialog | S19, Pixel fix 1 | Pass |
| Camera permission and the live viewfinder | Pixel re-test | Pass, but no real barcode was scanned and recorded |
| Cover photo upload to Storage | QA-ANDROID first run | Pass |
| Contacts denied → Settings → sync on return | Pixel re-test | Pass |
| Time-based flows (expiry, due tomorrow, overdue, weekly, end of the pick-up window) | QA-ANDROID time-based run, with backdated data on dev | Pass after bug D and the overdue timing fix |
| WhatsApp hand-offs | Web (URLs captured), phone A with WhatsApp | Texts checked; nothing sent. Phone B had no WhatsApp. |
| Android Back, keyboard over dialogs, Android 16 and 17 insets | QA-ANDROID | Pass, with fixes |
| Fixes from QA-V1.1 that were never clicked: B15 Decline all, B17 discard confirm (since re-checked on Pixel), Add confirm layout, B21 | QA-V1.1 "Left open" | Checked by typecheck and lint only (B17 later passed on the Pixel) |

### Never tested

| Area | Why |
|---|---|
| Push delivery and tapping a real push | No EAS project, so no push token is ever registered; every push logs "Push skipped: no tokens". Routing was tested only through deep links. |
| iOS (build, sign-in, contacts, camera, push, VoiceOver) | No iOS build has been made. |
| TalkBack, VoiceOver and 200 % system font | Planned as UX-FLOWS C14; never run on a device. The web accessibility tree was looked at once (QA-V1.1 C14). |
| Real SMS sign-in | Only the dev test numbers (+91 90000 00001 to 05) were used; prod has no signing-key fingerprints. |
| Anything on `lendshelf-prod` | Not run (README "Going live"). |
| App Check | The app has no App Check provider and enforcement is off. |
| Automatic contact re-sync after 24 h and the "New on LendShelf" chip on a device | Needs a day to pass; covered by unit tests only. |
| Android 12 and older (the one-time notification note) | No such device used. |
| No-network behaviour on a phone | No app-only way to go offline was available; buttons are not disabled offline anyway (QA-V1.1 B6). |
| Pull to refresh | Not implemented; lists update live. |
| Owner deleting their account while a book is out, on two phones | Covered by the integration test and the web run (V-C6); S16 tested the borrower leaving, not the owner. |
| Large libraries | The sizing assumption is about 10 users × 200 books; collections over 480 copies are refused by the shelf functions; no load test. |
| Request expiry racing an accept at 09:00 | The daily job uses a precondition write; there is no test for the race. |
