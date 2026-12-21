/**
 * Gemini on Vertex AI, shared by the web ISBN lookup and cover reading.
 *
 * Runs in the function's own project, signed in as the function's service
 * account (needs roles/aiplatform.user), so there is no API key.
 */

export const GEMINI_MODEL = "gemini-3.1-flash-lite";
export const GEMINI_TIMEOUT_MS = 30_000;

export type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } };

export interface GeminiRequest {
  contents: { role: "user"; parts: GeminiPart[] }[];
  tools?: { googleSearch: Record<string, never> }[];
  generationConfig?: { maxOutputTokens?: number; responseMimeType?: "application/json" };
}

export interface GeminiResponse {
  candidates?: {
    content?: { parts?: { text?: string; thought?: boolean }[] };
    finishReason?: string;
    groundingMetadata?: { groundingChunks?: { web?: { uri?: string; title?: string } }[] };
  }[];
}

export type GenerateContent = (request: GeminiRequest) => Promise<GeminiResponse>;

type Json = Record<string, unknown>;
export const isObj = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);

/** Collapsed whitespace, at most `max` characters; null when empty or not a string. */
export const clean = (v: unknown, max: number): string | null => {
  if (typeof v !== "string") return null;
  const s = v.replace(/\s+/g, " ").trim();
  return s ? s.slice(0, max) : null;
};

/** Up to 10 distinct, cleaned author names. */
export function cleanAuthors(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.map((a) => clean(a, 120)).filter((a): a is string => a !== null))].slice(0, 10);
}

/** The last `{...}` in the text (answer objects here have no nested objects). */
export function lastJsonObject(text: string): unknown {
  const end = text.lastIndexOf("}");
  const start = text.lastIndexOf("{", end);
  if (start < 0 || end < start) return undefined;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return undefined;
  }
}

/** The answer text, or null when Gemini gave none or was blocked or cut off. */
export function answerText(response: GeminiResponse): string | null {
  const candidate = response.candidates?.[0];
  if (!candidate || (candidate.finishReason && candidate.finishReason !== "STOP")) return null;
  return (candidate.content?.parts ?? []).map((p) => (p.thought ? "" : (p.text ?? ""))).join("");
}

/** Vertex AI `generateContent` for this project, signed in as the runtime service account. */
export function vertexGenerate(project: string, model = GEMINI_MODEL): GenerateContent {
  // Loaded on first use: only the functions that call Gemini need it.
  const { GoogleAuth } = require("google-auth-library") as typeof import("google-auth-library");
  const auth = new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-platform"] });
  const url = `https://aiplatform.googleapis.com/v1/projects/${project}/locations/global/publishers/google/models/${model}:generateContent`;
  return async (request) => {
    const token = await auth.getAccessToken();
    if (!token) throw new Error("no access token");
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`Vertex AI ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return (await res.json()) as GeminiResponse;
  };
}
