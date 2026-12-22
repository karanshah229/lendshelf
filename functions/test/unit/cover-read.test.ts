import { describe, expect, it, vi } from "vitest";
import { BookSourceError } from "../../src/lib/books.js";
import { parseCoverAnswer, readCoverText } from "../../src/lib/cover-read.js";
import type { GeminiRequest, GeminiResponse } from "../../src/lib/gemini.js";

const reply = (text: string, finishReason = "STOP"): GeminiResponse => ({
  candidates: [{ content: { parts: [{ text }] }, finishReason }],
});

describe("parseCoverAnswer", () => {
  it("reads title, authors, a printed ISBN and the language", () => {
    expect(
      parseCoverAnswer(
        '{"found": true, "title": " गोदान ", "authors": ["प्रेमचंद", "प्रेमचंद"], "isbn": "978-93-5213-907-1", "language": "HI"}',
      ),
    ).toEqual({ title: "गोदान", authors: ["प्रेमचंद"], isbn: "9789352139071", language: "hi" });
  });

  it("drops an invalid ISBN or language code but keeps the rest", () => {
    expect(
      parseCoverAnswer(
        '{"found": true, "title": "Malgudi Days", "authors": [], "isbn": "12345", "language": "English"}',
      ),
    ).toEqual({
      title: "Malgudi Days",
      authors: [],
      isbn: null,
      language: null,
    });
  });

  it("null when no book or no title was read", () => {
    expect(parseCoverAnswer('{"found": false}')).toBeNull();
    expect(parseCoverAnswer('{"found": true, "title": " "}')).toBeNull();
    expect(parseCoverAnswer("not json")).toBeNull();
  });
});

describe("readCoverText", () => {
  it("sends the photo inline with a JSON reply and no web search", async () => {
    const generate = vi.fn(async (_r: GeminiRequest) =>
      reply(
        '{"found": true, "title": "Malgudi Days: Stories", "authors": ["R. K. Narayan"], "isbn": null, "language": "en"}',
      ),
    );
    expect(await readCoverText("aGVsbG8=", "image/jpeg", generate)).toEqual({
      title: "Malgudi Days: Stories",
      authors: ["R. K. Narayan"],
      isbn: null,
      language: "en",
    });
    const request = generate.mock.calls[0]![0];
    expect(request.tools).toBeUndefined();
    expect(request.generationConfig?.responseMimeType).toBe("application/json");
    expect(request.contents[0]!.parts[0]).toEqual({ inlineData: { mimeType: "image/jpeg", data: "aGVsbG8=" } });
  });

  it("null when blocked or cut off", async () => {
    expect(
      await readCoverText("aGVsbG8=", "image/png", async () => reply('{"found": true, "title": "X"}', "SAFETY")),
    ).toBeNull();
    expect(await readCoverText("aGVsbG8=", "image/png", async () => ({}))).toBeNull();
  });

  it("an API failure is a source error", async () => {
    await expect(
      readCoverText("aGVsbG8=", "image/png", async () => {
        throw new Error("Vertex AI 503");
      }),
    ).rejects.toBeInstanceOf(BookSourceError);
  });
});
