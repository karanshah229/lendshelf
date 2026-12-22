import { Timestamp } from "firebase-admin/firestore";
import { describe, expect, it, vi } from "vitest";
import { BookSourceError } from "../../src/lib/books.js";
import { freshWebAnswer, lookupPlan } from "../../src/handlers/books.js";
import {
  findBookOnWeb,
  isbn10Of,
  parseWebAnswer,
  sourcesFrom,
  webLookupPrompt,
  type GeminiRequest,
  type GeminiResponse,
  WEB_LOOKUP_ATTEMPTS,
} from "../../src/lib/web-lookup.js";

const ANSWER =
  '{"found": true, "title": "Database Internals", "subtitle": null, "authors": ["Alex Petrov"], "publisher": "Shroff", "year": 2019}';
const redirect = (n: number) => `https://vertexaisearch.cloud.google.com/grounding-api-redirect/${n}`;

/** A grounded Gemini reply: a sentence, the JSON answer, and the pages it used. */
function reply(
  text: string,
  sites: string[] = ["buybooksindia.com", "sapnaonline.com"],
  finishReason = "STOP",
): GeminiResponse {
  return {
    candidates: [
      {
        content: { parts: [{ text }] },
        finishReason,
        groundingMetadata: { groundingChunks: sites.map((title, i) => ({ web: { uri: redirect(i), title } })) },
      },
    ],
  };
}

describe("web lookup helpers", () => {
  it("isbn10Of converts 978 ISBNs only", () => {
    expect(isbn10Of("9789352139071")).toBe("9352139070");
    expect(isbn10Of("9780306406157")).toBe("0306406152");
    expect(isbn10Of("9791032305690")).toBeNull();
  });

  it("the prompt names both ISBN forms and forbids guessing", () => {
    const p = webLookupPrompt("9789352139071");
    expect(p).toContain("9789352139071");
    expect(p).toContain("9352139070");
    expect(p).toMatch(/Do not guess/);
  });

  it("parseWebAnswer reads the JSON, joins the subtitle and rejects not-found answers", () => {
    expect(parseWebAnswer(`Here it is: ${ANSWER}`)).toEqual({
      title: "Database Internals",
      authors: ["Alex Petrov"],
      publisher: "Shroff",
      year: 2019,
    });
    expect(
      parseWebAnswer(
        '{"found": true, "title": "Golden Hindi", "subtitle": "Class 7", "authors": [], "publisher": null, "year": "2020"}',
      ),
    ).toEqual({
      title: "Golden Hindi: Class 7",
      authors: [],
      publisher: null,
      year: null,
    });
    expect(parseWebAnswer('{"found": false, "title": ""}')).toBeNull();
    expect(parseWebAnswer('{"found": true, "title": "  "}')).toBeNull();
    expect(parseWebAnswer("no json here")).toBeNull();
    expect(parseWebAnswer("{broken")).toBeNull();
  });

  it("parseWebAnswer reads the JSON on the last line after the sentence", () => {
    expect(parseWebAnswer(`The results {mostly} show one book.\n${ANSWER}`)?.title).toBe("Database Internals");
  });

  it("sourcesFrom keeps one link per site, at most 3, and skips unusable ones", () => {
    const r = reply(ANSWER, ["www.sapnaonline.com", "sapnaonline.com", "ebay.com", "", "mypustak.com", "biblio.com"]);
    r.candidates![0]!.groundingMetadata!.groundingChunks!.push({
      web: { uri: "http://insecure.example", title: "insecure.example" },
    });
    expect(sourcesFrom(r)).toEqual([
      { title: "sapnaonline.com", url: redirect(0) },
      { title: "ebay.com", url: redirect(2) },
      { title: "mypustak.com", url: redirect(4) },
    ]);
    expect(sourcesFrom({})).toEqual([]);
  });
});

describe("findBookOnWeb", () => {
  it("asks three times at once and returns a found answer with its sources", async () => {
    const generate = vi.fn(async (_r: GeminiRequest) => reply(`Shroff lists it.\n${ANSWER}`));
    const r = await findBookOnWeb("9789352139071", generate);
    expect(r).toEqual({
      title: "Database Internals",
      authors: ["Alex Petrov"],
      publisher: "Shroff",
      year: 2019,
      sources: [
        { title: "buybooksindia.com", url: redirect(0) },
        { title: "sapnaonline.com", url: redirect(1) },
      ],
    });
    expect(generate).toHaveBeenCalledTimes(WEB_LOOKUP_ATTEMPTS);
    const request = generate.mock.calls[0]![0];
    expect(request.tools).toEqual([{ googleSearch: {} }]);
    expect(request.contents[0]!.parts[0]).toEqual({ text: expect.stringContaining("9789352139071") });
  });

  it("one hit among misses and failures is enough, and an answer with sites wins", async () => {
    const generate = vi
      .fn()
      .mockResolvedValueOnce(reply('{"found": false}'))
      .mockRejectedValueOnce(new Error("Vertex AI 503"))
      .mockResolvedValueOnce(reply(ANSWER));
    expect((await findBookOnWeb("9789352139071", generate))?.title).toBe("Database Internals");
    const mixed = vi
      .fn()
      .mockResolvedValueOnce(reply(ANSWER, []))
      .mockResolvedValueOnce(reply('{"found": false}'))
      .mockResolvedValueOnce(reply(ANSWER, ["ebay.com"]));
    expect((await findBookOnWeb("9789352139071", mixed))?.sources).toEqual([{ title: "ebay.com", url: redirect(0) }]);
  });

  it("keeps an answer that comes without source links", async () => {
    const r = await findBookOnWeb("9789352139071", async () => reply(ANSWER, []));
    expect(r?.title).toBe("Database Internals");
    expect(r?.sources).toEqual([]);
  });

  it("ignores thought parts", async () => {
    const generate = async () => {
      const res = reply(ANSWER);
      res.candidates![0]!.content!.parts!.unshift({ text: '{"found": false}', thought: true });
      return res;
    };
    expect((await findBookOnWeb("9789352139071", generate))?.title).toBe("Database Internals");
  });

  it("null when nothing is found, when blocked or cut off, or with no answer", async () => {
    expect(await findBookOnWeb("9789352139071", async () => reply('{"found": false}'))).toBeNull();
    expect(await findBookOnWeb("9789352139071", async () => reply(ANSWER, [], "SAFETY"))).toBeNull();
    expect(await findBookOnWeb("9789352139071", async () => reply(ANSWER, [], "MAX_TOKENS"))).toBeNull();
    expect(await findBookOnWeb("9789352139071", async () => ({ candidates: [] }))).toBeNull();
    const partly = vi.fn().mockRejectedValueOnce(new Error("503")).mockResolvedValue(reply('{"found": false}'));
    expect(await findBookOnWeb("9789352139071", partly)).toBeNull();
  });

  it("a source error only when every request fails (the app shows the step as not answering)", async () => {
    await expect(
      findBookOnWeb("9789352139071", async () => {
        throw new Error("Vertex AI 429: quota");
      }),
    ).rejects.toBeInstanceOf(BookSourceError);
  });
});

describe("lookupBook helpers", () => {
  it("the plan includes the web step only when web lookup is on", () => {
    expect(lookupPlan({})).toEqual(["openLibrary", "googleBooks"]);
    expect(lookupPlan({ webLookup: async () => null })).toEqual(["openLibrary", "googleBooks", "web"]);
  });

  it("reuses a found answer for 30 days and a miss for 1", () => {
    const now = new Date("2026-12-18T00:00:00Z");
    const daysAgo = (d: number) => Timestamp.fromMillis(now.getTime() - d * 86_400_000);
    const s = { title: "T", authors: [], publisher: null, year: null, sources: [] };
    expect(freshWebAnswer(null, now)).toBeUndefined();
    expect(freshWebAnswer({ suggestion: s, checkedAt: daysAgo(29) }, now)).toBe(s);
    expect(freshWebAnswer({ suggestion: s, checkedAt: daysAgo(31) }, now)).toBeUndefined();
    expect(freshWebAnswer({ suggestion: null, checkedAt: daysAgo(0.9) }, now)).toBeNull();
    expect(freshWebAnswer({ suggestion: null, checkedAt: daysAgo(1.1) }, now)).toBeUndefined();
  });
});
