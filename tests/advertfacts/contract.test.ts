import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { ADVERT_CLAIMS, vehicleAdvertFacts } from "../../classes/advertfacts";
import { ADVERT_CLAIM_LABELS, advertFactsRow } from "../../app/utils/advertFacts";

const ROOT = path.join(__dirname, "..", "..");
// The app's prettier writes single quotes and no semicolons: both are reduced to the same tokens.
const normalized = (file: string): string =>
  fs.readFileSync(path.join(ROOT, file), "utf8").replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/'/g, '"').replace(/[\s;,]/g, "").replace(/=\|/g, "=");

describe("advert facts wire contract", () => {
  it("keeps the app's copy identical to the backend's", () => {
    const backend = normalized("classes/advertfacts/types.ts");
    expect(backend.length).toBeGreaterThan(800);
    expect(normalized("app/utils/advertFactsPublic.ts")).toBe(backend);
  });

  it("names every claim", () => {
    expect(Object.keys(ADVERT_CLAIM_LABELS).sort()).toEqual([...ADVERT_CLAIMS].sort());
  });

  it("the app accepts a row exactly as the job writes it", () => {
    const facts = vehicleAdvertFacts("Gol", "Financiación bancaria 100% en 60 cuotas. De la casa: entrega USD 4.000 y 24 cuotas de $ 9.500, aun en clearing. Permuto.", { priceUsd: 9_000, currency: "USD", usdUyu: 40 });
    expect(facts!.financing!.house!.instalment).toEqual({ amount: 9_500, currency: "UYU" });
    expect(advertFactsRow(JSON.parse(JSON.stringify(facts)))).toEqual(facts);
  });
});
