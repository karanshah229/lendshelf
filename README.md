# LendShelf

A private lending library for friends and family. Everyone lists the books they own; anyone who has your number saved in their phone can see your shared books, ask to borrow them, and read reviews. WhatsApp is where people talk — LendShelf is the system of record.

- **Start here, how it all works:** [docs/overview/](docs/overview/README.md) (user flows, core logic, architecture, decisions, feature and test maps) and the [illustrated user guide](docs/user-guide/USER-GUIDE.md)
- **Product and system spec:** [SPEC.md](SPEC.md)
- **Decisions made during the build:** [DECISIONS.md](DECISIONS.md)
- **Backend details (functions, payloads, tests, deploys):** [functions/README.md](functions/README.md)
- **Web app:** [apps/web/README.md](apps/web/README.md) and the [plan behind it](docs/web/WEB-APP-PLAN.md)

## Features (v1)

- Phone number sign-in (SMS code)
- One-way contact matching: if you have someone's number saved, you see their shared books
- Add books by ISBN scan (continuous), title/author search (Open Library), or by hand
- Collections (public or private); each copy is lendable, visible-only or hidden
- Borrow requests → WhatsApp with a prefilled message; owners accept, set due dates, confirm returns
- Lend to people who aren't on the app
- Reviews belong to the Book (not the copy); you see reviews from people you've saved
- Wishlist ("tell me when someone I know adds this") and "notify me when it's back"
- Push reminders for due/overdue books, plus a "Nudge on WhatsApp" button
- CSV / JSON export, in-app account deletion, light and dark mode

## Stack

Expo SDK 58 (React Native, Expo Router, TypeScript strict) · NativeWind + React Native Reusables (shadcn/ui for RN) · React Native Firebase on Android/iOS · a separate web app (Vite, React 19, React Router 7, Tailwind 4, shadcn/ui on Radix, Firebase JS SDK) · shared logic in `packages/core` · Cloud Functions v2 (Node 22, `asia-south1`) · Firestore · Cloud Storage · Expo push.

The repo is an npm workspace: the Expo app at the root, `packages/core` (`@lendshelf/core`: rules, Firestore hooks, stores, Firebase client) and `apps/web` (`@lendshelf/web`). Both apps hand the core their platform (storage, links, navigation, toasts, push, contacts) at startup: `src/platform-setup.ts` and `apps/web/src/platform-setup.ts`.

## Run it locally

The app always talks to a real Firebase project. Locally that is `lendshelf-dev`. There is no emulator mode and no demo data: dev starts empty, and you create accounts by signing in.

Prerequisites: Node 22, npm, and a Google account with access to `lendshelf-dev`. Java 21+ is only needed for the backend tests, and the Android SDK only for the Android build.

```powershell
npm install
npm --prefix functions install
```

Log in to Firebase. `npm run firebase:config` uses the Firebase CLI installed in `functions/`; a global `firebase login` works too.

```powershell
npm --prefix functions run firebase -- login
```

Download the app configs into `firebase-config/` (git-ignored):

```powershell
npm run firebase:config
```

Start the web app against dev:

```powershell
npm run web:dev
```

Open http://localhost:5173 and sign in with a dev test number, +91 90000 00001 to 05. These numbers don't send an SMS. Their code is in `firebase-config/TEST-NUMBERS.md` (git-ignored) or in the Firebase console (Authentication → Sign-in method → Phone).

On localhost the test numbers skip reCAPTCHA once `localStorage['lendshelf.testSignIn']` is `'1'`. The Expo app's own web build (`npm run dev:web`, port 8081) still works for checking phone screens in a browser.

Web has no address book, so the Contacts screen lets you add numbers by hand. To see contact matching, sign in with two test numbers and add one to the other.

## Environments

`APP_ENV` picks the Firebase project when the app is bundled or prebuilt (app.config.ts).

| Env | Firebase project | Selected when | App config comes from | Run / build |
|---|---|---|---|---|
| `dev` | `lendshelf-dev` | `APP_ENV=dev`, or `APP_ENV` not set (the default) | `firebase-config/dev/` | `npm run web:dev`; Android: [Android build](#android-build); web app live at https://lendshelf-dev-app.web.app (`npm run deploy:dev:web`) |
| `prod` | `lendshelf-prod` | Only `APP_ENV=prod` (never implicit) | `firebase-config/prod/` | `APP_ENV=prod` builds; web app live at https://lendshelf.web.app (`npm run deploy:prod:web`, needs the owner's OK) |

Notes:

- `npm run firebase:config` downloads both environments. `npm run firebase:config -- dev` fetches one only.
- `npm start`, `npm run web` and `npm run android` with no variables build against `dev`.
- app.config.ts stops with an error if `APP_ENV` is anything other than `dev` or `prod`, or if the config files for that environment are missing.
- Dev has the test numbers above. Prod has none.

## Checks

Everything the app and web CI job runs, in one go:

```powershell
npm run check
```

Or one at a time:

```powershell
npm run typecheck
```

```powershell
npm run lint
```

```powershell
npm run format:check
```

```powershell
npm run test:coverage
```

```powershell
npm run web:test
```

- **Lint** runs Expo's rules plus SonarQube's JavaScript rules (`eslint-plugin-sonarjs`) on the app, the core, the web app and the Cloud Functions. Bugs are errors; style findings are warnings.
- **Format:** Prettier. A pre-commit hook (Husky + lint-staged) lints and formats staged files.
- **Coverage:** Jest writes `coverage/lcov.info` and fails below the current floor (`coverageThreshold` in package.json); the web app and functions write their own lcov files.
- **SonarQube** runs locally: `npm run sonar` starts a SonarQube Community server in Docker (`scripts/sonar/compose.yml`), runs every coverage suite, scans and prints the quality gate and issue counts. The dashboard is at http://localhost:9000; the admin password and token it creates on first run are in the git-ignored `.sonar/local.json`. `npm run sonar -- --no-tests` reuses the coverage already on disk, `npm run sonar -- --down` stops the server.
- **CI** (`.github/workflows/ci.yml`) runs all of this plus the functions' emulator suites on every push and pull request. A SonarQube Cloud job is there too, off unless the repository variable `SONAR_ENABLED` is `true` and the `SONAR_TOKEN` secret is set.

```powershell
npm --prefix functions test
```

The backend tests start their own throwaway Firebase emulator from `firebase.test.json` with `--project demo-lendshelf`, so they never touch dev or prod. This emulator is test infrastructure only; the app never uses it. It needs Java 21 or newer. `functions/scripts/firebase.mjs` uses `JAVA_HOME` or `java` on `PATH` if it is new enough; otherwise it looks for Android Studio's bundled JBR, common JDK folders or `LENDSHELF_JAVA_HOME`. Ports and details are in [functions/README.md](functions/README.md).

## Project layout

| Path | What's there |
|---|---|
| `packages/core/` | `@lendshelf/core`: logic shared by both apps (features' rules and hooks, Firestore hooks, stores, types, Firebase client, `platform/`) |
| `apps/web/` | `@lendshelf/web`: the web app ([README](apps/web/README.md)) |
| `index.ts`, `src/platform-setup.ts` | The Expo app's entry: hands the core its platform, then starts Expo Router |
| `src/app/` | Expo Router routes: `(auth)` sign-in, `(onboarding)` terms of use and name, `(app)/(tabs)` Discover · My books · Loans · Me, plus book, copy, person, add, shelves, lend, review, wishlist, terms; `privacy` sits at the root so every step can open it |
| `src/components/ui/` | shadcn-style components (React Native Reusables) |
| `src/features/` | The Expo app's screens' components (their logic is in `packages/core/features/`) |
| `packages/core/firebase/` | `index.ts` (JS SDK, web) and `index.native.ts` (React Native Firebase) with the same API |
| `functions/` | Cloud Functions, rules tests, integration tests, deploy scripts |
| `firestore.rules`, `storage.rules` | Security rules |
| `firebase.json`, `.firebaserc` | Deploy config; aliases `dev` and `prod`, no default project |
| `firebase.test.json` | The backend tests' throwaway emulator (shifted ports, no UI) |
| `scripts/` | `firebase-config.mjs` (`npm run firebase:config`) |
| `firebase-config/<env>/` | Real app configs for `dev` and `prod` (git-ignored, downloaded) |
| `docs/ux/` | UX v1.1 flows, review, QA run and screenshots |

## Going live

### Done

| Item | `lendshelf-dev` | `lendshelf-prod` |
|---|---|---|
| Plan | Blaze | Blaze |
| Firestore in `asia-south1`, rules and indexes deployed | Yes | Yes |
| Phone auth on, SMS limited to India (IN) | Yes | Yes |
| All 22 Cloud Functions deployed in `asia-south1` | Yes | Yes |
| Storage bucket in `us-central1` (inside the free tier), rules deployed | Yes | Yes |
| Android, iOS and web apps registered (`com.karanshah229.lendshelf`) | Yes | Yes |
| Test phone numbers | +91 90000 00001 to 06 | +91 90000 00010 (Play reviewer) |
| SHA-1 / SHA-256 of the signing key | Debug keystore and the EAS key of `com.karanshah229.lendshelf.dev` | EAS upload key and the Play app signing keys (classical, post-quantum, previous) |
| End-to-end check on web (sign-in, account setup, save name, contact matching) | Passed | Not run |

Deploy steps, IAM gotchas and the budget alert are in [functions/README.md → Deploying to dev / prod](functions/README.md#deploying-to-dev--prod).

### Left to do

1. **Signing keys.** Done on 5 Dec 2026: the prod Android app has the EAS upload key and every Play app signing key (Play Console → Protected with Play → App signing). If Play changes the signing key, add the new fingerprints there too. Local release APKs are signed with the debug keystore (android/app/build.gradle), so they only work against dev.
2. **App Check.** The app doesn't include the App Check SDK yet. Add it, then set `ENFORCE_APP_CHECK=true` for the functions (see functions/README.md).
3. **Expo / EAS and push.** Done: the EAS project `@karanshah229/lendshelf` (id in `app.config.ts`), `com.karanshah229.lendshelf.dev` registered in `lendshelf-dev` with the EAS key's SHA-1 / SHA-256, `GOOGLE_SERVICES_JSON` on EAS for all three environments, and EAS-managed keystores for both app ids. Left: the FCM V1 service account keys (steps 5 to 8 of [Push notifications setup](#push-notifications-setup)); iOS isn't set up.
4. **Builds for testers**:
   - Android APK: `npx eas-cli build -p android --profile dev` (once EAS is set up), or build locally (see [Android build](#android-build)).
   - iOS: `npx eas-cli build -p ios`, then `npx eas-cli submit -p ios` to TestFlight (needs your Apple Developer account).
   - JavaScript-only changes: send them over the air with `npm run update:dev` or `npm run update:prod` (see [Over-the-air updates](#over-the-air-updates)).
5. **Play Console.** Privacy policy and account deletion pages, Data safety answers, store listing text, permissions and the release track are in [docs/release/PLAY-STORE.md](docs/release/PLAY-STORE.md). The pages are live on dev (`npm run deploy:dev:hosting`). Once they have been reviewed, deploy them to prod with `npm run deploy:prod:hosting`.
6. **Google Books key**: done on dev and prod (22 Dec 2026), see [functions/README.md → Google Books key](functions/README.md#google-books-key). Gemini web lookup and cover reading are also on for both.

## Push notifications setup

Pushes go through the Expo push service. Expo hands them to FCM on Android and APNs on iOS. The backend sends them from Cloud Functions (`functions/src/lib/push.ts`). The app registers its Expo push token with `registerPushToken` (`src/lib/push.ts`).

**Layout.** There is one EAS project, `lendshelf`, with two app variants:

| EAS build profile | `APP_ENV` | App id (Android and iOS) | Firebase project | Output |
|---|---|---|---|---|
| `development` | `dev` | `com.karanshah229.lendshelf.dev` | `lendshelf-dev` | Dev client APK / iOS internal build |
| `dev` | `dev` | `com.karanshah229.lendshelf.dev` | `lendshelf-dev` | APK, internal distribution |
| `prod` | `prod` | `com.karanshah229.lendshelf` | `lendshelf-prod` | AAB for Play, iOS store build |

Why:

- EAS stores push credentials per app id. A separate dev id lets each id carry the FCM key of its own Firebase project.
- Both variants share one EAS project id, so all Expo push tokens belong to one project.
- The dev build installs next to the store app, and the two signing keys never clash.
- Local builds are unchanged. They keep `com.karanshah229.lendshelf` unless you set `APP_ID=com.karanshah229.lendshelf.dev`.

**Firebase config files on EAS.** `firebase-config/` is git-ignored, so EAS never sees it. app.config.ts first reads the path in `GOOGLE_SERVICES_JSON`, `GOOGLE_SERVICE_INFO_PLIST` and `FIREBASE_WEB_JSON`. If a variable is unset or its file doesn't exist, it falls back to `firebase-config/<env>/`. On EAS these are "file" environment variables. Native builds on EAS don't need `web.json`.

### Owner steps

You need an Expo account. iOS also needs a paid Apple Developer account. Keep every key file outside the repo, and delete it once it's uploaded.

1. Log in to EAS: `npx eas-cli login`.
2. Create the EAS project: `npx eas-cli init`. It can't edit the dynamic app.config.ts, so it prints the project id. Paste that id into `EAS_PROJECT_ID_DEFAULT` in app.config.ts and commit it. The id isn't a secret. `EAS_PROJECT_ID`, `EAS_PROJECT_ID_DEV` or `EAS_PROJECT_ID_PROD` still override it if set.
3. Register the dev variant in Firebase. In the `lendshelf-dev` console, add an Android app and an iOS app, both with the id `com.karanshah229.lendshelf.dev`. Download the new `google-services.json` and `GoogleService-Info.plist` for these apps. For local builds of this variant, also add the debug keystore's SHA-1 and SHA-256 to the new Android app. (`npm run firebase:config` takes the first app it finds, so it may fetch the other app's `.plist`.)
4. Upload the Firebase config files to EAS. On expo.dev, open the project, then **Environment variables** → **Add variables**. Use type **File** and visibility **Secret**:
   - `GOOGLE_SERVICES_JSON`: the dev file for `development` and `preview`; `firebase-config/prod/google-services.json` for `production`.
   - `GOOGLE_SERVICE_INFO_PLIST`: the same split, with the `.plist` files.
   - The CLI can do this too (`npx eas-cli env:create --help` lists the file option).
5. Check that FCM V1 is on. In each Firebase project, open **Project settings** → **Cloud Messaging**. "Firebase Cloud Messaging API (V1)" must say Enabled.
6. Create an FCM V1 key for `lendshelf-dev`. Open **Project settings** → **Service accounts** → **Generate new private key**.
7. Upload it for the dev app id. Run `npx eas-cli credentials -p android`. Pick the `dev` profile, then **Google Service Account** → **Manage your Google Service Account Key for Push Notifications (FCM V1)** → **Set up** → **Upload a new service account key**.
8. Repeat steps 6 and 7 for `lendshelf-prod`, with the `prod` profile (`com.karanshah229.lendshelf`).
9. iOS only: register your test devices with `npx eas-cli device:create`. On the first iOS build, answer yes to "Setup Push Notifications" and to generating a new APNs key. One APNs key serves both bundle ids. You can also do this later from `npx eas-cli credentials -p ios`.
10. Add the EAS signing fingerprints to Firebase, or phone sign-in fails. `npx eas-cli credentials -p android` shows the SHA-1 and SHA-256 per app id. Add them to the matching Android app in Firebase. For prod, also add the Play app signing key later.
11. Optional, recommended before prod: turn on enhanced push security.
    1. On expo.dev, create an access token (**Account settings** → **Access tokens**).
    2. Store it for each project: `npm --prefix functions run firebase -- functions:secrets:set EXPO_ACCESS_TOKEN --project dev` (then `--project prod`).
    3. Set `USE_EXPO_ACCESS_TOKEN=true` in `functions/.env.dev` and `functions/.env.prod`, then deploy the functions.
    4. Only then switch on **Enhanced security for push notifications** on expo.dev. Sends without the token fail from that moment.
    5. Don't set `USE_EXPO_ACCESS_TOKEN=true` before the secret exists: the deploy fails.
12. Build: `npx eas-cli build -p android --profile dev`. Install the APK from the link or QR code. The store build is `npx eas-cli build --profile prod`.

### Testing a push end to end (dev)

1. Install the `dev` build on a real phone. Sign in with a dev test number.
2. Allow notifications (the pre-prompt, or **Me** › **Notifications**).
3. In the `lendshelf-dev` Firestore console, open `users/{uid}`. `pushTokens` should hold an `ExponentPushToken[...]`. If it's empty, check the device log for "No EAS projectId".
4. Send a test push from https://expo.dev/notifications to that token. It should arrive.
5. Now test the backend. Run `npm run dev:web` and sign in with a second test number. Save the phone user's number and ask to borrow one of their books. The phone should show "Borrow request".
6. If nothing arrives, read the function logs: `npm --prefix functions run firebase -- functions:log --project dev`. "Expo push ticket errors" with `InvalidCredentials` means the FCM key (step 7) or the APNs key (step 9) is missing.

### Costs

- The Expo push service is free.
- EAS Build's free plan has a small monthly build quota in a low-priority queue. Paid plans add builds. See expo.dev/pricing.
- iOS needs the Apple Developer Program (yearly fee). Play needs a one-off developer fee.
- The access-token secret costs cents at most in Secret Manager.
- Free alternatives to EAS Build:
  - Build locally with Gradle (see [Android build](#android-build)). Pushes still work, because the credentials live in the EAS project, not the build. For the dev variant, set `APP_ID=com.karanshah229.lendshelf.dev` and put the dev app's `google-services.json` in `firebase-config/dev/`.
  - `npx eas-cli build --local` runs the EAS build on your own machine. It needs macOS or Linux; on Windows, use WSL.

## Android build

This uses Continuous Native Generation: `android/` is generated by `expo prebuild` and isn't committed. The commands below are for Git Bash on Windows, run from the repo root. Run `npm run firebase:config` first.

**Windows long-path workaround.** The SDK's default CMake 3.22.1 ships ninja 1.10, which fails on react-native-reanimated's long object paths. Use a newer CMake/ninja; Visual Studio's works:

```bash
export ANDROID_HOME="$LOCALAPPDATA/Android/Sdk"
VSCM="/c/Program Files/Microsoft Visual Studio/18/Community/Common7/IDE/CommonExtensions/Microsoft/CMake"
export PATH="$VSCM/Ninja:$PATH"
```

After every `prebuild --clean`, point Gradle at that CMake:

```bash
echo 'cmake.dir=C:/Program Files/Microsoft Visual Studio/18/Community/Common7/IDE/CommonExtensions/Microsoft/CMake/CMake' > android/local.properties
```

(Not verified: installing CMake 3.31.x from Android Studio's SDK Manager and pointing `cmake.dir` at it should also work.)

**Release APK for a physical phone (ARM).** The app talks to `lendshelf-dev` (or `lendshelf-prod`) over the internet. Sign-in sends a real SMS; on dev you can use the test numbers instead (see [Run it locally](#run-it-locally)).

Prebuild copies `firebase-config/<env>/google-services.json` into `android/app`, so run prebuild again whenever you switch environment (add `--clean` for a fresh `android/`, then rewrite `android/local.properties`). Keep `APP_ENV` set for the Gradle build too, because it bundles the JS.

```bash
export APP_ENV=dev   # or prod
npx expo prebuild --platform android
# Windows: the JDK fails with "Unable to establish loopback connection" under the 8.3 temp path
mkdir -p android/.jtmp && export JAVA_TOOL_OPTIONS="-Djdk.net.unixdomain.tmpdir=$(cygpath -w "$PWD/android/.jtmp")"
(cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a && ./gradlew --stop)
adb -s <serial> install -r android/app/build/outputs/apk/release/app-release.apk
```

Notes:

- A cold build takes 30+ minutes on a busy machine; incremental builds are around 15 minutes.
- Use `-PreactNativeArchitectures=arm64-v8a` for real phones (`x86_64` for an Android emulator virtual device).
- Local release APKs are signed with the standard React Native debug keystore. Its SHA-1 / SHA-256 are registered on dev only, so phone sign-in works on dev but not on prod. Prod needs the fingerprints of the real release key or the Play app signing key (see [Going live](#going-live)).

## Over-the-air updates

JavaScript, styling and image changes can reach installed apps through EAS Update, with no new Play build or Play review. Changes to native code still need a new build (see [Android build](#android-build)).

| Command | Channel | Builds that get it |
|---|---|---|
| `npm run update:dev -- --message "<what changed>"` | `dev` | EAS `dev` profile APKs (`com.karanshah229.lendshelf.dev`) |
| `npm run update:prod -- --message "<what changed>"` | `prod` | Play builds from the EAS `prod` profile |

The `development` profile also has a channel (`development`). Development builds load updates from the dev client's menu, not at startup.

How it works:

- **Who gets an update.** A build gets an update only when the update's channel and runtime version match the build's. The runtime version is the app `version` in `app.config.ts` (the `appVersion` policy).
- **Native changes.** Bump `version` whenever native code changes, such as a new native library, an Expo SDK upgrade, or a config plugin or permission change. Builds that are already installed then never get an update they can't run.
- **When it applies.** A release build downloads a new update in the background at launch and uses it from the next cold start. Testing it can take up to two cold starts.
- **Why the scripts set `APP_ENV` and `APP_ID`.** `eas update` builds the bundle on this machine and bakes `app.config.ts` into it, and that file defaults to dev. The scripts set the right values for each channel. Don't run plain `eas update` for prod.
- **Cost.** Free on the Expo Free plan: 1,000 monthly active users, 100 GiB bandwidth and 20 GiB storage a month, with no overage charges on Free ([expo.dev/pricing](https://expo.dev/pricing)).
- **Which builds can update.** Only builds that include `expo-updates` can update over the air. That is every build from 0.2.1 on. The 0.2.0 Play build (versionCode 3) and earlier APKs never update over the air.
