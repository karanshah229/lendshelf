/**
 * Read a book's details from a photo of its cover (or title or copyright page),
 * so a book no catalogue knows can be added without typing it all in. Gemini
 * reads the photo; there is no web search here. The app puts what it read into
 * the type-it-in form for the user to check.
 */
import { BookSourceError } from "./books.js";
import { answerText, clean, cleanAuthors, isObj, lastJsonObject, type GenerateContent } from "./gemini.js";
import { normaliseIsbn } from "./isbn.js";

export interface CoverText {
  title: string;
  authors: string[];
  /** Only when printed on the photo (copyright page or back cover). */
  isbn: string | null;
  /** ISO 639-1 code of the language the title is in, e.g. "hi". */
  language: string | null;
}

export const COVER_READ_PROMPT = [
  "This is a photo of a book: its front cover, title page or copyright page.",
  "Read what is printed on it. Copy the title and author names as printed, in the script they are printed in. Do not translate them.",
  "If they are printed in capital letters, write them in normal capitalisation (R. K. Narayan, not R. K. NARAYAN).",
  "Leave out series names, slogans, prices and publisher marketing. Put a subtitle after the title, separated by a colon.",
  "Give the ISBN only if it is printed on the photo. Give the language of the title as a two-letter ISO 639-1 code.",
  "If the photo is not a book or you cannot read a title, set found to false.",
  "Reply with only this JSON object:",
  '{"found": true or false, "title": string, "authors": [string], "isbn": string or null, "language": string or null}',
].join("\n");

/** Parse Gemini's JSON answer. Null when it read no title. */
export function parseCoverAnswer(text: string): CoverText | null {
  const json = lastJsonObject(text);
  if (!isObj(json) || json.found !== true) return null;
  const title = clean(json.title, 300);
  if (!title) return null;
  const isbn = typeof json.isbn === "string" ? normaliseIsbn(json.isbn) : null;
  const lang = typeof json.language === "string" ? json.language.trim().toLowerCase() : "";
  return {
    title,
    authors: cleanAuthors(json.authors),
    isbn,
    language: /^[a-z]{2}$/.test(lang) ? lang : null,
  };
}

/** Ask Gemini what the photo says. Null when it can't read a book there. Throws BookSourceError when the API fails. */
export async function readCoverText(
  image: string,
  mimeType: string,
  generate: GenerateContent,
): Promise<CoverText | null> {
  let text: string | null;
  try {
    text = answerText(
      await generate({
        contents: [{ role: "user", parts: [{ inlineData: { mimeType, data: image } }, { text: COVER_READ_PROMPT }] }],
        generationConfig: { maxOutputTokens: 1024, responseMimeType: "application/json" },
      }),
    );
  } catch (err) {
    throw new BookSourceError(`Cover reading failed: ${err instanceof Error ? err.message : String(err)}`);
  }
  return text === null ? null : parseCoverAnswer(text);
}
