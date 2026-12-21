/**
 * Secret holding the Google Books API key. Google refuses requests without one
 * (HTTP 429, keyless daily quota 0). Bound to `resolveBook` only when
 * USE_GOOGLE_BOOKS_KEY=true (see index.ts), and read from process.env.
 * In its own file so index.ts doesn't load books.ts on every cold start.
 */
export const GOOGLE_BOOKS_API_KEY_SECRET = "GOOGLE_BOOKS_API_KEY";
