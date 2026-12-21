import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { isExcluded, LOCALE_CODES } from "../../classes/rag/sources";

// The backend cannot import the app package, so the list of locales lives twice. This test reads
// the app's source as text and fails when a locale is added there and not here.
const LOCALES_TS = readFileSync(resolve(__dirname, "../../app/utils/locales.ts"), "utf8");

function appLocaleCodes(): string[] {
  const core = /CORE_LOCALES\s*=\s*\[([^\]]*)\]/.exec(LOCALES_TS)?.[1] ?? "";
  const coreCodes = [...core.matchAll(/'([a-z-]+)'/g)].map((m) => m[1]!);
  const extra = LOCALES_TS.slice(LOCALES_TS.indexOf("export const EXTRA_LOCALES"));
  const extraBlock = extra.slice(0, extra.indexOf("])"));
  const extraCodes = [...extraBlock.matchAll(/code:\s*'([a-z-]+)'/g)].map((m) => m[1]!);
  return [...coreCodes, ...extraCodes].filter((code) => code !== "es");
}

describe("RAG locale exclusion", () => {
  it("knows every locale the app serves", () => {
    const app = appLocaleCodes();
    expect(app.length).toBeGreaterThan(30);
    expect([...LOCALE_CODES].sort()).toEqual([...app].sort());
  });

  it("excludes the mirrors of the extra locales, not only /en and /pt", () => {
    expect(isExcluded("/id/pizarra")).toBe(true);
    expect(isExcluded("/fr/historico")).toBe(true);
    expect(isExcluded("/zh")).toBe(true);
    expect(isExcluded("/he/comparar")).toBe(true);
  });

  it("keeps Spanish pages whose first segment only starts like a locale", () => {
    expect(isExcluded("/pizarra")).toBe(false);
    expect(isExcluded("/idioma")).toBe(false);
    expect(isExcluded("/historico/brou/usd")).toBe(false);
    expect(isExcluded("/")).toBe(false);
  });
});
