# Maestro UI tests

End-to-end flows that drive the real Android app on a phone over ADB, against the `lendshelf-dev` project. They complement the Jest and Vitest suites (see [docs/overview/TEST-MAP.md](../docs/overview/TEST-MAP.md)), which never render a screen. Flows that need two people run on one phone by signing out and in as another dev test account.

## Flows

| Flow (Maestro name) | File | Tags | Accounts |
|---|---|---|---|
| Sign out and back in | [flows/sign-out-and-in.yaml](flows/sign-out-and-in.yaml) | `auth` | Ravi |
| Find a book | [flows/find-a-book.yaml](flows/find-a-book.yaml) | `discover` | Ravi |
| Lists and history | [flows/lists-and-history.yaml](flows/lists-and-history.yaml) | `discover` | Ravi |
| Reading | [flows/reading.yaml](flows/reading.yaml) | `reading` | Ravi |
| Wishlist Ask button | [flows/wishlist-ask-button.yaml](flows/wishlist-ask-button.yaml) | `home`, `wishlist` | Ravi |
| Long confirm label | [flows/long-confirm-label.yaml](flows/long-confirm-label.yaml) | `dialogs`, `loans` | Ravi |
| Loans - no due date | [flows/loans-no-due-date.yaml](flows/loans-no-due-date.yaml) | `loans` | Ravi |
| Add books and manage the library | [flows/library.yaml](flows/library.yaml) | `library` | Ravi |
| Profile and export | [flows/profile-and-export.yaml](flows/profile-and-export.yaml) | `me` | Ravi |
| Feature tour | [flows/tour.yaml](flows/tour.yaml) | `me` | Ravi |
| Loans - requests | [flows/loans-requests.yaml](flows/loans-requests.yaml) → [steps/loans-requests](steps/loans-requests) | `loans` | Asha, Ravi |
| Loans - lend and return | [flows/loans-return.yaml](flows/loans-return.yaml) → [steps/loans-return](steps/loans-return) | `loans` | Ravi, Asha |
| Loans - competing requests | [flows/loans-competing.yaml](flows/loans-competing.yaml) → [steps/loans-competing](steps/loans-competing) | `loans` | Ravi, Meera, Asha |
| Reviews | [flows/reviews.yaml](flows/reviews.yaml) | `reviews` | Ravi, Asha, Meera |
| Account switch and visibility | [flows/account-switch.yaml](flows/account-switch.yaml) | `auth`, `visibility` | Meera, Ravi |
| New user and delete account | [flows/new-user-and-delete-account.yaml](flows/new-user-and-delete-account.yaml) | `auth`, `account` | throwaway 04, Ravi |

The loan flows are split into one file per person's turn under [steps/](steps) (each starts by switching to that person), so a failing turn can be run on its own while debugging. Shared pieces live in [subflows/](subflows):

| Subflow | Does |
|---|---|
| `as-user.yaml` (`as-asha`, `as-ravi`, `as-meera`, `as-throwaway`) | Opens the app as that test user: signs out whoever is signed in, signs in, checks Me shows the right number |
| `sign-in.yaml` / `sign-out.yaml` | Phone number and code; handles the name step for a new number and the Contacts step without inviting anyone |
| `open-book.yaml` | Home search → Book page |
| `to-tabs.yaml` | Back to the tab bar from any pushed screen |
| `back-to-app.yaml` | Returns from a WhatsApp hand-off (Chrome on this phone, which has no WhatsApp) or the share sheet without touching it |
| `dismiss-push-ask.yaml` | Answers the notification pre-prompt with "Not now" |

## Coverage

What each flow in [USER-FLOWS.md](../docs/overview/USER-FLOWS.md) and each scenario in [MULTI-DEVICE-TESTS.md](../docs/ux/MULTI-DEVICE-TESTS.md) gets from Maestro, and what stays manual.

| Flow | Maestro file | Automated | Stays manual |
|---|---|---|---|
| F1 Sign in and set up | sign-out-and-in, new-user-and-delete-account | Invalid number, wrong code, Resend countdown, Back from the code screen, sign-in; new account: name step and "Use a different number", Contacts step (left with Skip/Continue), Home setup card or empty circle | Allowing contacts (system prompt), Contacts are off → Settings, sync errors and quota, real SMS |
| F2 Find a book | find-a-book, lists-and-history, account-switch | Browse tab: Your circle row and the headed sections, the Available now page (/browse/available: count line, search, no-match state), search with a circle match ("Available from"), "You own it", no match → catalogue results, Book page sections, Copy page available and not lending, Person page with filter | Catalogue outage, copy hidden while open (needs two phones) |
| F3 Ask to borrow | loans-requests, loans-competing | Ask sheet with note and pickup, Send request, "Requested" row, Copy page "Request sent", Cancel request ("Not now" first) | The WhatsApp message itself (the flow comes straight back), request expiry (7 days) |
| F4 Answer a request | loans-requests, loans-competing | Needs-you cards, decline with "I'm reading it", accept with the preset due date and success sheet, grouped card "2 people want" → Lend to one, the other declined as lent to someone else; borrower sees each answer in words | Choose who (3+ requesters), Decline all, racing a cancel (S4) |
| F5 Pick up, return, confirm | loans-requests, loans-return, loans-competing, loans-no-due-date | Pick-up window wording both sides, Not collected → Close loan, I've returned it ("Not yet" first), Not back yet, Change due date (+1 week) with timeline, a loan with no due date: Set date (1 week) then Remove due date (loans-no-due-date), Got it back from the card (one tap) and from a row (confirm sheet), closed loan timeline | Push texts |
| F6 Overdue and nudges | long-confirm-label (due-today loan) | "Due today" rows and the Got it back confirm on a loan due today | Anything that needs the date to pass (overdue cards, Nudge, reminders): backend tests cover the reminder rules |
| F7 Lend in person | loans-return, loans-no-due-date, new-user-and-delete-account | Lend a book → Which book? → On LendShelf contact or Someone else (with and without a number), due chips and the No due date chip, Lent screen ("They'll see it…", "isn't on LendShelf. Invite them?"), borrower sees it under With you | Picking from the phone's address book list, Invite and Tell them on WhatsApp |
| F8 Add books | library | Search → add, ISBN → Look up this ISBN → add (duplicate warning), Type it in → catalogue check → confirm step, Discard confirm (Keep editing / Discard), the Remove from your wishlist prompt after adding a wishlisted book (wishlisted first from the Book page heart, then Remove) | Scan with the camera, cover photo; a typed book is not saved (it would leave a custom catalogue record) |
| F9 Manage my library | library, loans-requests | Sharing Lendable / Not lending / Hidden, Hide with a pending request (Hide and decline), Edit edition, New collection, share switch, move up/down, rename, move a copy, delete collection (books move), delete a copy, Delete disabled while out | Make private / delete collection with pending requests (S9), 480-book limit |
| F10 Reviews | reviews, loans-return | Write (stars and text), edit, delete; review stars on a returned loan open the review screen | Push "How was it?" |
| F11 Wishlist and notify | wishlist-ask-button, loans-return, loans-competing, account-switch | Wishlist toggle, Home From your wishlist, wishlist screen, Notify me when it's back, server-made back-watch, Turn off / on Notify me, watch clears on return, Ask again | Wishlist push when a friend adds the book |
| F12 Notifications | profile-and-export, all loan flows | Me row state, pre-prompt answered "Not now" when it shows | System permission dialog, push delivery and tapping a push |
| F13 Profile and contacts | profile-and-export | Edit pickup note and put it back exactly, Contacts screen (look only), Invite friends reaches the share sheet | Sync now (it would re-check this phone's address book), the share sheet itself |
| F14 Export | profile-and-export | CSV and JSON reach the share sheet with the file name | Saving or sending the file |
| F15 Sign out and delete | sign-out-and-in, new-user-and-delete-account | Sign out confirm; delete account pre-check, type DELETE, back to Welcome; the lender sees "left LendShelf" and closes the loan | WhatsApp "Tell <name>" from the pre-check |
| F16 Reading | reading, reviews | Every Book page state, Me › Reading lists, share switch, a friend's view (Home "Your circle is reading", Person page Reading now) | Turning the switch off and checking the friend's view (rules tests cover it), the 5-book cap |
| Theme, privacy | profile-and-export | Theme switch restored to what it was, Privacy policy opens | |
| Lists and history | lists-and-history | Home's Available to borrow section; Browse search kept after opening a book and cleared after switching tabs; New this week and Popular in your circle pages (count lines); Loan history (count line, Lent / Borrowed / Requests / All chips, search with no match, Clear search); Wishlist page search and chips (when it is long enough to show them) | Home's New this week and Your circle is reading depend on dev data dates, so they are not asserted |
| Feature tour | tour | Me › Take the tour, all 6 steps with the current wording, Back, Done ends on Home, Android back ends it part way | The first-run start after onboarding: the sign-in subflow skips it (`skip-tour.yaml`) |

| Scenario | Maestro | Notes |
|---|---|---|
| S0 One-way visibility | account-switch, loans-competing, find-a-book | Meera sees only Asha; Ravi can't see Meera's Project Hail Mary |
| S1 Borrow, happy path | loans-return (lend in person) + loans-requests (accept) | "Live within 10 s" across phones stays manual |
| S2 Decline with each reason | loans-requests | "I'm reading it" and Not lending (through Hide); "Lent to someone else" through S3 |
| S3 Competing requests | loans-competing | Automated |
| S4 Stale actions and races | — | Needs two phones acting at the same moment |
| S5 Return dispute | loans-return | Automated |
| S6 Not collected | loans-requests, loans-competing | Automated |
| S7 Due date change | loans-return, loans-no-due-date | Automated, including setting and removing a date on a loan with none |
| S8 Hide while someone looks | loans-requests | Hiding with a pending request; the viewer's open Copy page switching live needs two phones |
| S9 Delete a shared collection with a request | — | Manual |
| S10 Owner records a loan to an app user | loans-return | Automated |
| S11 Wishlist hit | — | Needs a friend to add a new book; the push isn't delivered anyway |
| S12 Notify me when it's back | loans-return | Automated (in-app; the push stays manual) |
| S13 Reviews visibility | reviews | Automated |
| S14 Live updates and refresh | — | Two phones |
| S15 Switching accounts on one phone | account-switch, every multi-account flow | Automated |
| S16 A person leaves with an active loan | new-user-and-delete-account | Automated with a loan recorded to the throwaway number |
| S17 Overdue and Nudge | — | Needs backdated data and the daily job |
| S18 Deep link to someone else's loan | account-switch | An unknown loan id shows "This isn't shared with you any more" |
| S19 Notification permission | — | System dialog |

## Dev data the flows rely on, and leave alone

The flows use the existing dev accounts and undo what they change. Every loan a flow opens ends declined, cancelled, not collected or returned (closed loans stay in Loans › History, which is expected). Copies, collections, reviews, wishlist entries, reading marks, the pickup note and the theme are put back. The throwaway account (04) is created and deleted by its flow.

They rely on this existing data:

| Needed | Used by |
|---|---|
| Asha (01) and Ravi (02) have each other saved; Meera (03) has Asha saved; Ravi and Meera don't see each other | all multi-account flows |
| Asha's *Atomic Habits* available, not marked or reviewed by Ravi, not on his wishlist | reading, wishlist-ask-button, find-a-book, library, reviews, loans-competing |
| Ravi's *Sapiens*, *The Alchemist*, *The Hobbit* and *Siddhartha* available | loans-requests, loans-return, loans-no-due-date, new-user-and-delete-account |
| A book Ravi has lent out (*Animal Farm* with Asha) | long-confirm-label, account-switch, library |
| *Project Hail Mary* on Ravi's wishlist, a copy with Meera | account-switch |
| Asha's *Malgudi Days QA* set to Not lending | find-a-book |
| Meera has her own review of *Atomic Habits* (fine either way: reviews checks that Ravi's isn't shown to her) | reviews |

### If a run stops half-way

A locked phone or a crash can leave a turn unfinished. `npm run e2e` always signs Ravi back in afterwards, and before the full suite it runs [reset.yaml](reset.yaml), which undoes the Library and Reading / wishlist items below whenever they are there (skip it with `--no-reset`; run it alone with `npm run e2e -- maestro/reset.yaml`). The rest still needs a look by hand:

- **Loan flows:** open Loans as Ravi and as Asha (and Meera for competing requests). Close anything the flow opened: Got it back / Not collected for loans, Decline or Cancel request for requests. Asha's back-watch on The Alchemist clears itself when it is returned.
- **Library (reset.yaml):** delete any Hidden copy of Atomic Habits on Ravi's shelf and the "E2E Shelf" / "E2E Shelf 2" collection. A leftover copy also hides the Wishlist button on that book, so the wishlist flow fails too.
- **Reviews:** delete Ravi's review of Atomic Habits.
- **Reading / wishlist (reset.yaml):** Remove from Read and On wishlist on Atomic Habits as Ravi.
- **Profile:** Ravi's pickup note is "Indiranagar, weekday evenings after 7".
- **Delete account:** if the throwaway (04) still exists, sign in as 04 and delete it; mark The Hobbit back as Ravi.

## Last full run

2026-11-28, Pixel 6a (Android 17), CLI 2.12.1: 82 minutes for all 13 flows plus finish. The three loan flows take 12 to 14 minutes each, because every turn signs in as another person. Reviews failed on a wrong assumption about dev data (Meera's own review). That was fixed and Reviews passed on its own; the other 12 passed in the run. Per flow: sign out and in 3m, find a book 2.5m, reading 2m, wishlist 1.5m, long confirm 1m, library 9m, profile 3.5m, reviews 7.5m, account switch 3m, new user and delete 9.5m.

## App bug found by the flows (fixed)

Typing in the middle of a prefilled text field inside a dialog came out reversed on Android (tap mid-way into Me › Edit profile › Pickup note, type a, b, c: you got "cba"; Collections › Rename too). Dialogs draw their content through a portal that passes each new value on one render late, so React Native wrote the old text back and the cursor returned to where you tapped. `Input` and `Textarea` now show typed text at once (`src/components/ui/shown-value.ts`). The profile flow types in the middle of the pickup note to check it, then cancels.

## 1. Install the Maestro CLI on Windows

Maestro needs Java 17 or newer (`java -version`) and ADB (Android SDK platform-tools).

1. Download `maestro.zip` from the [Maestro releases](https://github.com/mobile-dev-inc/maestro/releases) (CLI 2.12.1 was used here) and check it against `checksums_sha256.txt` from the same release.
2. Unzip it so that the launcher ends up at `%USERPROFILE%\.maestro\bin\maestro.bat` (the zip holds a `maestro` folder with `bin` and `lib`; copy those two into `%USERPROFILE%\.maestro`).
3. Optional: add `%USERPROFILE%\.maestro\bin` to `PATH`. `npm run e2e` finds it there either way; set `MAESTRO_BIN` to use another location.

```powershell
& "$env:USERPROFILE\.maestro\bin\maestro.bat" --version
```

`npm run e2e` turns off Maestro's usage analytics for its runs (`MAESTRO_CLI_NO_ANALYTICS=1`).

## 2. Build and install the release APK

Follow [docs/overview/ARCHITECTURE.md §5.4](../docs/overview/ARCHITECTURE.md) for the Windows build environment (`ANDROID_HOME`, Visual Studio's CMake and Ninja in `android/local.properties`, `JAVA_TOOL_OPTIONS=-Djdk.net.unixdomain.tmpdir=...`). Then, from the repo root with `APP_ENV` unset or `dev`, generate `android/` if it is missing or out of date (re-point `cmake.dir` afterwards, as §5.4 says):

```powershell
npx expo prebuild --platform android
```

```powershell
cd android; ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a; cd ..
```

```powershell
adb -s 32231JEGR12038 install -r android/app/build/outputs/apk/release/app-release.apk
```

The APK is `com.karanshah229.lendshelf`, signed with the debug keystore, so it signs in on dev only. A cold build takes 30+ minutes; skip it when the installed app already matches the code you want to test.

## 3. Run the flows

Connect the phone over USB with USB debugging on, unlock it and keep the screen on (Developer options › Stay awake, while charging, helps: a full run takes over an hour). `npm run e2e` stops at once if the phone is locked. Check it shows up:

```powershell
adb devices -l
```

Run every flow (the order is set in [flows/config.yaml](flows/config.yaml)):

```powershell
npm run e2e -- --device 32231JEGR12038
```

Run one flow:

```powershell
npm run e2e -- --device 32231JEGR12038 maestro/flows/reading.yaml
```

Run a group by tag (see the Flows table), for example all loan flows:

```powershell
npm run e2e -- --device 32231JEGR12038 --include-tags loans
```

Run one person's turn of a loan flow while debugging (it expects the state the earlier turns leave):

```powershell
npm run e2e -- --device 32231JEGR12038 --no-finish maestro/steps/loans-return/c-ravi-not-back-yet.yaml
```

After the flows, pass or fail, `npm run e2e` runs [finish.yaml](finish.yaml) to sign Ravi back in (skip it with `--no-finish`). Other options starting with `--` are passed to `maestro test`. `--device` is needed when ADB lists the phone twice (USB and wireless debugging) or more than one phone is attached; without it Maestro uses `ANDROID_SERIAL` or asks.

### The phone

- **No WhatsApp** on the Pixel, so wa.me links open Chrome. The flows never tap a WhatsApp button themselves, but sending a request opens one automatically; `back-to-app.yaml` returns without touching it.
- **Chrome's first-run screen** must have been completed once by hand: Firebase phone sign-in sometimes checks the phone in a Chrome tab after Send code, and a pending first-run screen blocks it.
- **Contacts permission is granted** on this phone, so a new account's Contacts step checks the address book by itself. The flows never tap Sync now or Allow, and only the throwaway account goes through that step.

### Sign-in codes

The flows sign in with the dev test numbers +91 90000 00001 to 05 (Asha, Ravi, Meera, Kabir, Zoya; Kabir's 04 is the throwaway account the delete-account flow creates and deletes). Their codes are never written into the flows or these docs. `npm run e2e` reads them from the environment (`CODE_1` … `CODE_5`) or, if those aren't set, from the git-ignored `firebase-config/TEST-NUMBERS.md`, and passes them to Maestro as `-e CODE_n=…` without printing them. Calling Maestro yourself works the same way:

```powershell
maestro --device 32231JEGR12038 test -e CODE_1=… -e CODE_2=… -e CODE_3=… -e CODE_4=… -e CODE_5=… maestro/flows
```

The code is typed with a `label`, so Maestro's console output doesn't show it. Maestro's own debug folder (`%USERPROFILE%\.maestro\tests\<run>`) does record it in its logs; that folder is local to your machine and outside the repo. Delete old runs there if that matters.

### When a flow fails

Maestro prints the failing step and the debug folder, which has a screenshot and the screen's UI tree. `maestro --device 32231JEGR12038 hierarchy` dumps the live UI tree; `maestro studio` opens an interactive picker in the browser. Then see "If a run stops half-way" above.

## Writing flows

- Select by visible text or screen-reader label (`accessibilityLabel`). Text fields that Android names only by their placeholder have a `testID` (`id: "phone-number"`, `ask-note`, `borrower-name`, `borrower-phone`, `delete-confirm`); switches are matched by their row text plus `checked: true/false`. Text selectors are regular expressions that must match the whole text and ignore case, so "Pickup note" also matches the heading "PICKUP NOTE". Escape `?`, `(` and `+` as `\\?` inside double quotes, or match around them with `.*`.
- Row and card labels are often "Title, detail" (`"Contacts, .*"`, `"Atomic Habits, .*"`); a bare title can also match a search box that holds the same text.
- The app uses curly apostrophes (`’`): write `I’m reading this`, not `I'm`.
- A dialog over a page with a button of the same name: wait for the dialog, then tap with `index: 1` (the page's button comes first). `below:` and `above:` compare tops, so they can pick the page's button.
- Wait for a closing dialog to disappear (`extendedWaitUntil: notVisible`) before tapping what was under it.
- Don't tap into the middle of prefilled text (see the bug above). Erase from the end and check the field's text before saving.
- A YAML value with `${a ? b : c}` must be quoted.
- Never tap Allow on a system prompt, a WhatsApp or Tell/Message button, Sync now, or a confirm that changes data you don't undo in the same flow.
- Start each turn with an `as-<user>.yaml` subflow and end the flow with dev data as it was.
