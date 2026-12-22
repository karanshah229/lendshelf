/**
 * Last-resort ISBN lookup: Gemini, grounded with Google Search, searches for
 * the exact ISBN and reads bookshop and library listings. Used only after
 * LendShelf, Open Library and Google Books all miss (many Indian and reprint
 * editions).
 *
 * The answer is a suggestion: the app shows it and the user confirms it before
 * it becomes a Book (`confirmWebBook`).
 * Runs on Gemini through Vertex AI (lib/gemini.ts).
 */
import { BookSourceError } from "./books.js";
import {
  answerText,
  clean,
  cleanAuthors,
  isObj,
  lastJsonObject,
  type GeminiRequest,
  type GeminiResponse,
  type GenerateContent,
} from "./gemini.js";

export type { GeminiRequest, GeminiResponse, GenerateContent } from "./gemini.js";
/**
 * Searches run at once per lookup; any one that finds the book wins. Gemini's
 * answers vary a lot from run to run (on our test set, a second run found 7 of
 * the 15 books the first missed), and parallel tries cost no extra waiting.
 */
export const WEB_LOOKUP_ATTEMPTS = 3;

export interface WebSource {
  title: string;
  url: string;
}

export interface WebSuggestion {
  title: string;
  authors: string[];
  publisher: string | null;
  year: number | null;
  /** Pages the search used, when Gemini reports them (it often doesn't). */
  sources: WebSource[];
}

/** ISBN-10 for a 978 ISBN-13 (listings often show only the 10-digit form). */
export function isbn10Of(isbn13: string): string | null {
  if (!/^978\d{10}$/.test(isbn13)) return null;
  const core = isbn13.slice(3, 12);
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += (10 - i) * Number(core[i]);
  const check = (11 - (sum % 11)) % 11;
  return core + (check === 10 ? "X" : String(check));
}

/**
 * Asking for a sentence before the JSON matters: with a JSON-only reply,
 * Gemini returns no grounding sources at all.
 */
export function webLookupPrompt(isbn13: string): string {
  const isbn10 = isbn10Of(isbn13);
  return [
    `Find the book with ISBN ${isbn13}${isbn10 ? ` (ISBN-10 ${isbn10})` : ""} using Google Search.`,
    "Search for the exact ISBN and read the results. Report a book only if a result clearly shows this exact ISBN.",
    "If no result shows it, set found to false. Do not guess from similar numbers or similar titles.",
    "First write one or two sentences saying what the search results show. Then, on the last line, write only this JSON object:",
    '{"found": true or false, "title": string, "subtitle": string or null, "authors": [string], "publisher": string or null, "year": number or null}',
  ].join("\n");
}

/** Parse the model's JSON answer. Null when it found nothing or the answer is unusable. */
export function parseWebAnswer(text: string): Omit<WebSuggestion, "sources"> | null {
  const json = lastJsonObject(text);
  if (!isObj(json) || json.found !== true) return null;
  const title = clean(json.title, 250);
  if (!title) return null;
  const subtitle = clean(json.subtitle, 200);
  const authors = cleanAuthors(json.authors);
  const year =
    typeof json.year === "number" && Number.isInteger(json.year) && json.year > 1400 && json.year < 2200
      ? json.year
      : null;
  return {
    title: subtitle && !title.toLowerCase().includes(subtitle.toLowerCase()) ? `${title}: ${subtitle}` : title,
    authors,
    publisher: clean(json.publisher, 120),
    year,
  };
}

/**
 * The pages the search used, one per site, at most 3. Gemini gives the site
 * name as the title and a Google redirect link as the url.
 */
export function sourcesFrom(response: GeminiResponse): WebSource[] {
  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const seen = new Set<string>();
  const out: WebSource[] = [];
  for (const chunk of chunks) {
    const url = chunk.web?.uri;
    const title = clean(chunk.web?.title, 200);
    if (!url || !/^https:\/\//.test(url) || !title) continue;
    const site = title.toLowerCase().replace(/^www\./, "");
    if (seen.has(site)) continue;
    seen.add(site);
    out.push({ title: site, url });
    if (out.length === 3) break;
  }
  return out;
}

/** One grounded request. Null when it found nothing or the answer was blocked or cut off. */
async function askOnce(request: GeminiRequest, generate: GenerateContent): Promise<WebSuggestion | null> {
  const response = await generate(request);
  const text = answerText(response);
  const answer = text === null ? null : parseWebAnswer(text);
  return answer ? { ...answer, sources: sourcesFrom(response) } : null;
}

/**
 * Ask Gemini (grounded with Google Search) which book an ISBN is, with
 * WEB_LOOKUP_ATTEMPTS requests at once. Prefers an answer that names its
 * sites. Null when none finds a result showing the ISBN. Throws
 * BookSourceError only when every request fails.
 */
export async function findBookOnWeb(isbn13: string, generate: GenerateContent): Promise<WebSuggestion | null> {
  const request: GeminiRequest = {
    contents: [{ role: "user", parts: [{ text: webLookupPrompt(isbn13) }] }],
    tools: [{ googleSearch: {} }],
    generationConfig: { maxOutputTokens: 1024 },
  };
  const results = await Promise.allSettled(
    Array.from({ length: WEB_LOOKUP_ATTEMPTS }, () => askOnce(request, generate)),
  );
  const answers = results.flatMap((r) => (r.status === "fulfilled" && r.value ? [r.value] : []));
  if (answers.length) return answers.find((a) => a.sources.length) ?? answers[0]!;
  if (results.every((r) => r.status === "rejected")) {
    const err = (results[0] as PromiseRejectedResult).reason;
    throw new BookSourceError(`Web lookup failed: ${err instanceof Error ? err.message : String(err)}`);
  }
  return null;
}
