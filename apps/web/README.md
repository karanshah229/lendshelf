# LendShelf web app

The browser version of LendShelf: Vite, React 19, React Router 7, Tailwind 4 and shadcn/ui-style components on Radix. All rules, Firestore hooks and stores come from [`@lendshelf/core`](../../packages/core); this app only draws pages. See [docs/web/WEB-APP-PLAN.md](../../docs/web/WEB-APP-PLAN.md) for why it is built this way.

## Run it

```powershell
npm run web:dev
```

The app runs on http://localhost:5173 against `lendshelf-dev` (`APP_ENV=dev`, the default). It reads the Firebase web config from the git-ignored `firebase-config/<env>/web.json` (`npm run firebase:config`). On localhost, the dev test numbers in `firebase-config/TEST-NUMBERS.md` sign in without reCAPTCHA once `localStorage['lendshelf.testSignIn'] = '1'` is set.

| Script (from the repo root) | What it does |
|---|---|
| `npm run web:dev` | Dev server on port 5173 |
| `npm run web:build` | Typecheck and production build into `apps/web/dist` |
| `npm run web:test` | Vitest (jsdom) |
| `npm run deploy:dev:web` / `deploy:prod:web` | Build for the environment and deploy to its Firebase Hosting `app` site |

## How the code is laid out

```text
src/
├─ main.tsx              # imports platform-setup first, then renders <App />
├─ platform-setup.ts     # setAppEnv + setPlatform for the browser
├─ app.tsx               # routes (lazy pages), Root (session bootstrap, theme, toasts)
├─ gate.tsx              # sign-in steps: /phone → /code → /accept-terms → /name → /contacts → app
├─ components/           # shared by every area: ui/ (shadcn), Page, Section, BookCover, …
├─ features/<area>/      # components used by one area's pages
└─ pages/<area>/         # one file per route, default export
```

| Area | Pages | Expo screens they match |
|---|---|---|
| discover | `/` Home, `/search` Browse, `/browse/:list`, `/book/:workId`, `/person/:uid`, `/wishlist`, `/reading`, `/review/:workId` | `src/app/(app)/(tabs)/index.tsx`, `search.tsx`, `browse/`, `book/`, `person/`, `wishlist.tsx`, `reading.tsx`, `review/` |
| library | `/my-books`, `/copy/:itemId`, `/shelves`, `/add`, `/pick-copy` | `my-books.tsx`, `copy/`, `shelves.tsx`, `add.tsx`, `pick-copy.tsx` |
| loans | `/loans`, `/loan/:loanId`, `/loan-history`, `/lend/:itemId` | `loans.tsx`, `loan/`, `loan-history.tsx`, `lend/` |
| me | `/me`, `/contacts`, `/privacy`, `/terms`, `/accept-terms` | `me.tsx`, `contacts.tsx`, `privacy.tsx`, `terms.tsx`, `(onboarding)/accept-terms.tsx` |

(The `wishlist`, `reading` and `review` pages live under `pages/me/` because of their URLs, but belong to the discover area.)

## Conventions

- **Logic comes from the core.** Import hooks, rules, wording and types from `@lendshelf/core/...`, exactly as the Expo screen does. Don't copy logic into the web app. Mobile-only UI files (`src/**/*.tsx` in the Expo app) are a reference for behaviour and wording, never imported.
- **Same words as the phone app.** Titles, button labels, toasts and empty states match the Expo screen, so the two apps feel like one product.
- **Web patterns, not phone patterns.** Use real links (`<Link to>`) for anything that opens a page, so it can open in a new tab. Bottom sheets become `Dialog` or `Sheet`. Lists get hover states. Wide screens use the space: grids of covers, two columns on detail pages (content left, actions right).
- **Tab pages are headed summaries.** Each section has a readable heading, a count and a capped preview (about 6 books or 5 to 10 rows) with "See all" on the heading line (`<Section seeAll>`). The full list is its own page with search and filters.
- **Every page uses `<Page>`.** It sets the document title, the heading, the back button and the width.
- **States.** Loading shows skeletons (`RowSkeletons`, `GridSkeletons`), errors show `ErrorState`, empty lists show `EmptyState` with the Expo screen's words.
- **Accessibility.** Every control has a name, icons are `aria-hidden`, errors use `FieldError` and `aria-describedby`, dialogs have titles, and focus is visible. Keyboard users must be able to reach everything.
- **Side effects go through the core.** WhatsApp, sharing and navigation from core code use `platform()`; in pages, use `react-router`'s `useNavigate` and `<Link>`.
- **Tests.** Put Vitest tests next to the code as `*.test.tsx` for any component with logic of its own (filters, form validation, state that changes). `src/test/setup.ts` installs a fake platform.
