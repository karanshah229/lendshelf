import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { acceptTermsSchema } from "../../src/handlers/account.js";
import { parseInput } from "../../src/lib/errors.js";
import { TERMS_VERSION } from "../../src/lib/terms.js";

describe("acceptTerms input", () => {
  it("takes a version from 1 up to the current one", () => {
    expect(parseInput(acceptTermsSchema, { version: 1 })).toEqual({ version: 1 });
    expect(parseInput(acceptTermsSchema, { version: TERMS_VERSION })).toEqual({ version: TERMS_VERSION });
  });

  it.each([
    [{}],
    [{ version: 0 }],
    [{ version: -1 }],
    [{ version: 1.5 }],
    [{ version: "1" }],
    [{ version: null }],
    [{ version: TERMS_VERSION + 1 }],
  ])("rejects %j", (data) => {
    expect(() => parseInput(acceptTermsSchema, data)).toThrow(/Invalid request/);
  });
});

describe("TERMS_VERSION", () => {
  it("matches the version the apps show (packages/core/features/terms/terms.ts)", () => {
    const core = readFileSync(resolve(__dirname, "../../../packages/core/features/terms/terms.ts"), "utf8");
    expect(core).toContain(`export const TERMS_VERSION = ${TERMS_VERSION};`);
  });
});
