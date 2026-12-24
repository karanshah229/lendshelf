# Google Play release

What Play Console asks for, with the answers drafted from the code. Check every answer against the app before submitting: Play rejects listings whose Data safety form doesn't match what the app does.

Blocking steps outside Play Console (EAS, signing keys, prod sign-in) are in README → *Going live*.

## Play Console state (5 Dec 2026)

The app is `com.karanshah229.lendshelf` in the personal developer account (`com.lendshelf.app` is taken on Play).

| Section | State |
|---|---|
| Privacy policy, Ads, Advertising ID, Target audience, Government apps, Financial features, Health apps, Data safety | Saved, with the answers below |
| Sign-in details | +91 90000 00010, its code (entered by the owner) and the instructions are saved |
| Review | All changes, including release 2 (0.1.0) on Closed testing - Alpha, sent for review on 6 Dec 2026 |
| Content rating | Saved 6 Dec 2026, "All other app types". Yes to: user content sharing, user content as the main content, friends-only interaction, online content (book data from Open Library / Google Books). No to everything else: no block, report or chat moderation; no violence, sexual content, language or drugs in catalogue content; no location sharing, purchases or rewards. Result: 12+ (IARC, USK, ClassInd), Teen (ESRB), Parental guidance (PEGI), all "Users interact" |
| Default store listing | Name "LendShelf: Book Lending", the descriptions below, icon, feature graphic, screenshots 1 to 5 in order. AI asset declaration: "Don't label" (all graphics are script renders or real captures) |
| Store settings | Category Books & reference; contact email and website as below |
| Closed testing - Alpha | India only. Email list "LendShelf testers" (6 addresses on 23 Dec 2026). Feedback email set. Active, latest release 4 (0.2.1). The AAB is uploaded by hand. Opt-in link: https://play.google.com/apps/testing/com.karanshah229.lendshelf |

## Public pages

The privacy policy and the account deletion page are static files in `hosting/public/`, served by Firebase Hosting.

| Page | Dev (for review) | Prod (Play Console) |
|---|---|---|
| Privacy policy | https://lendshelf-dev.web.app/privacy | https://lendshelf-prod.web.app/privacy |
| Delete your account | https://lendshelf-dev.web.app/delete-account | https://lendshelf-prod.web.app/delete-account |

- Deploy: `npm run deploy:dev:hosting`, and `npm run deploy:prod:hosting` once the pages are approved.
- Contact email on both pages: karanshah229+lendshelf@gmail.com. Use the same address as the store listing contact.
- **Owner decisions in the text:**
  - "Delete the account within 30 days" for requests sent without the app.
  - "Only for people aged 18 or over" (was "under 13" until 24 Dec 2026).
- `privacy.html` repeats the in-app screen (`src/app/(app)/privacy.tsx`) and adds the Camera, Children and Contact sections. Change both together.

## Data safety form

The app has no ads, analytics or crash reporting SDKs. All traffic is HTTPS.

| Question | Answer |
|---|---|
| Does the app collect or share any of the required user data types? | Yes |
| Is all user data encrypted in transit? | Yes |
| Do you provide a way for users to request that their data is deleted? | Yes: in the app (Me → Delete account) and at the delete-account URL |

### Data types

"Shared" means sent to a third party. Showing a user's books to their own contacts happens because the user chose to, so Play doesn't count it as sharing. Firebase, Expo push, Open Library and Google Books act as service providers, which Play also doesn't count as sharing. None of the data types below is shared.

| Category › Type | Collected | Required or optional | Processed ephemerally | Purposes |
|---|---|---|---|---|
| Personal info › Name | Yes | Required | No | App functionality, Account management |
| Personal info › Phone number | Yes | Required (sign-in) | No | App functionality, Account management |
| Personal info › User IDs | Yes (Firebase user id) | Required | No | App functionality, Account management |
| Contacts › Contacts | Yes (phone numbers only) | Optional | No. Numbers that don't match a user are discarded right after the check, but matches are kept as links | App functionality |
| Photos and videos › Photos | Yes (cover photos for books added by hand) | Optional | No | App functionality |
| App activity › Other user-generated content | Yes (books, collections, reviews, ratings, loan messages, wishlist) | Required | No | App functionality |
| App activity › Other actions | Yes (reading history: started and finished dates) | Optional | No | App functionality |
| Device or other IDs › Device or other IDs | Yes (push token; the Firebase installation ID exists on every install) | Required | No | App functionality |

Not collected: location, financial info, health, messages (chats happen in WhatsApp), audio, files, calendar, web browsing, and app info and performance.

**Check before submitting:** Firebase Authentication (phone sign-in) and App Check may process IP addresses and device information to block abuse. Firebase publishes the answers its SDKs need on its "Data disclosure for Google Play's data safety section" page. Add whatever that page lists for Auth, Firestore, Functions, Storage and (once added) App Check.

## Permissions to declare

| Permission | Why | Play declaration |
|---|---|---|
| `READ_CONTACTS` | Find the people you know on LendShelf | None needed for this one. The contacts step explains the matching before Android's prompt, which covers Play's prominent-disclosure rule. Keep that screen as it is |
| `CAMERA` | Scan ISBN barcodes; take a cover photo | None |
| `POST_NOTIFICATIONS` | Loan requests, due dates, "it's back" alerts | None |
| `SYSTEM_ALERT_WINDOW` | Removed in `app.config.ts` (`blockedPermissions`), because the app never draws over other apps | Check the prod AAB's manifest doesn't list it |
| `RECORD_AUDIO`, `WRITE_CONTACTS` | Removed | None |

## App content

| Section | Answer |
|---|---|
| Privacy policy | Prod privacy URL above |
| App access | All features need sign-in. Give reviewers a prod test phone number and its fixed code (Firebase console › Authentication › Sign-in method › Phone › test numbers). Prod has +91 90000 00010 (code in the git-ignored `firebase-config/TEST-NUMBERS.md`). Mention that the app is more useful with a second account, and seed that account with a few books |
| Ads | No ads |
| Content rating | IARC questionnaire: category "Social" or "Reference". Users interact (borrow requests, reviews visible to contacts). There is no chat inside the app, no location sharing and no purchases |
| Target audience | 18 and over. Any age group under 18 brings in the Families policy in some countries. The privacy policy and terms of use say 18 or over (since 24 Dec 2026) |
| News app | No |
| Government app | No |
| Financial features | None |
| Health | None |
| Data safety | As above |
| Account deletion | Delete-account URL above |

## Store listing (draft)

**App name** (30 characters max): `LendShelf: Book Lending` (23)

**Short description** (80 characters max):

> See which books your friends own, borrow them, and track who has yours. (72)

**Full description** (4,000 characters max):

> LendShelf is a private lending library for you and the people in your phone's contacts.
>
> Add the books you own by scanning the barcode, searching, or typing them in. Your friends and family who use LendShelf can see what's on your shelves, and you can see theirs. No public profiles and no strangers: only people who have your number saved.
>
> Borrow a book in two taps. Send a request, agree a pickup, and LendShelf keeps track of who has it and when it's due. You get a reminder before the due date, and the owner sees when it's back.
>
> Lend to anyone, even if they don't use the app. Record the loan with their name and number so you never forget who has your copy.
>
> Keep a wishlist. When a friend adds a book you want, or a lent-out copy comes back, LendShelf tells you.
>
> Track your reading. Mark what you're reading and what you've finished, and see what your friends are reading too. Turn it off whenever you like.
>
> Write short reviews and star ratings that your friends can read before they borrow.
>
> Private by design:
> • Sign in with your phone number. No email or password.
> • Your address book is never stored. We only keep matches with people already on LendShelf.
> • Private collections and hidden books stay visible only to you.
> • No ads, no trackers, and we never sell your data.
> • Export everything as CSV or JSON, or delete your account at any time.
>
> Chats about pickup happen in WhatsApp, so there's no new inbox to check.

**Category:** Books & Reference. **Tags:** books, library, lending.

**Contact details:** karanshah229+lendshelf@gmail.com (required) and, optionally, a website (`https://lendshelf-prod.web.app`).

### Graphics

All made by scripts, so they can be redone after a redesign:

1. `npm run e2e -- maestro/store/screenshots.yaml --no-finish` captures the raw screens on the phone as Ravi (dev test data with real covers; Me is never opened, since it shows the number) (Maestro keeps them under `~/.maestro/tests/`).
2. `node scripts/store-graphics.mjs --from-maestro` copies them into `store/raw/`, then renders the icon, the feature graphic and the captioned screenshots into `store/`. Captions are in the script.


| Asset | Size | State |
|---|---|---|
| App icon | 512×512 PNG, 32-bit, no transparency needed | [store/icon-512.png](store/icon-512.png) |
| Feature graphic | 1024×500 JPG or PNG | [store/feature-graphic.png](store/feature-graphic.png) |
| Phone screenshots | 2–8, 16:9 or 9:16, 320–3840 px on each side | [store/screenshot-1.png](store/screenshot-1.png) to `screenshot-5.png`, 1080×1920 with a caption |

## Release track

- A **personal** developer account created after November 2023 must run a closed test with at least 12 testers for 14 days in a row before it can apply for production. An organisation account can go straight to production. Check which one this is in Play Console › Settings.
- Upload the AAB from `npx eas-cli build -p android --profile prod`. Turn on Play App Signing. Then add the SHA-1 and SHA-256 of the upload key and of the Play app signing key to the prod Firebase Android app (README → *Going live*, item 1).
