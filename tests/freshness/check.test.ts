import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { stampProjection, staleDocuments, staleInside, staleLists, writtenAt } from "../../classes/freshness/check";
import { WATCHED, type Watched } from "../../classes/freshness/registry";

const NOW = new Date("2026-12-25T13:26:00Z");
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();
const one = (over: Partial<Watched> = {}): Watched => ({ what: "ranking de préstamos", db: "app", collection: "loantiersnapshots", maxDays: 10, ...over });

describe("los documentos que publica el sitio", () => {
  it("avisa del que se congeló aunque su job termine bien", async () => {
    expect(await staleDocuments([one()], async () => ({ updatedAt: new Date(daysAgo(47)) }), NOW)).toEqual(["ranking de préstamos: 47 días sin actualizarse (límite 10)"]);
    expect(await staleDocuments([one()], async () => ({ asOf: daysAgo(6) }), NOW)).toEqual([]);
  });

  it("uno que falta o no se puede leer también se avisa", async () => {
    const failing = async () => Promise.reject(new Error("timeout"));
    expect(await staleDocuments([one()], async () => null, NOW)).toEqual(["ranking de préstamos: no hay nada guardado"]);
    expect(await staleDocuments([one()], failing, NOW)).toEqual(["ranking de préstamos: no se pudo leer (timeout)"]);
    // Uno que todavía se está llenando no se congeló; con documento se vigila como los demás.
    expect(await staleDocuments([one({ filling: true })], async () => null, NOW)).toEqual([]);
    expect(await staleDocuments([one({ filling: true })], async () => ({ asOf: daysAgo(12) }), NOW)).toHaveLength(1);
  });

  it("encuentra la fecha también adentro de `doc`", () => {
    expect(writtenAt({ key: "x", doc: { asOf: daysAgo(1) } })).toBe(Date.parse(daysAgo(1)));
  });

  it("si el documento se reescribe sin leer la fuente, mira la fecha de la lectura", async () => {
    const sales = { generatedAt: daysAgo(0), snapshot: { sourceReadAt: daysAgo(47) } };
    const watched = one({ stamp: "snapshot.sourceReadAt" });
    expect(await staleDocuments([watched], async () => sales, NOW)).toHaveLength(1);
    expect(stampProjection(watched)).toEqual({ "snapshot.sourceReadAt": 1 });
  });

  it("cada uno se vigila una vez y el job está registrado", () => {
    const names = WATCHED.map(({ collection, key, stamp }) => `${collection}:${key}:${stamp ?? ""}`);
    expect(new Set(names).size).toBe(names.length);
    expect(readFileSync("scripts/deploy-backend.sh", "utf8")).toContain("currency-data-freshness");
    expect(readFileSync("ecosystem.config.js", "utf8")).toContain("dist/sync_data_freshness.js");
  });
});

describe("lo que un documento fresco todavía esconde", () => {
  const rate = { teaPct: 30, teaMaxPct: null, isTea: true, plusVat: null, sourceUrl: "https://oca.uy", period: null, conflict: null };

  it("un prestamista que ya nadie puede leer y una tabla del BCU que ya venció", () => {
    const rates = { oca: { ...rate, scrapedAt: daysAgo(31) }, anda: { ...rate, scrapedAt: daysAgo(8) }, cerrada: { ...rate, scrapedAt: daysAgo(90) } };
    expect(staleInside({ rates }, { vigenteDesde: "2026-12-01" }, NOW)).toEqual(["tasa de oca: última lectura comprobada el 2026-11-24"]);
    expect(staleInside({ rates: {} }, { vigenteDesde: "2026-11-01" }, NOW)).toHaveLength(1);
  });

  it("una lista oficial con edición nueva, vencida o que ya no se encuentra", () => {
    const list = { id: "facultad", label: "lista de la Facultad", url: "https://odon.uy/a.pdf", validTo: "2026-12-31", askedAt: "2026-12-24", seenAt: "2026-12-24", newer: null, known: [] };
    expect(staleLists([list, { ...list, validTo: null }], NOW)).toEqual([]);
    expect(staleLists([{ ...list, newer: "https://odon.uy/b.pdf" }], NOW)).toEqual(["lista de la Facultad: hay una edición más nueva, https://odon.uy/b.pdf"]);
    // It ended, and the next one is not out: nothing to load until it is, or until it takes too long.
    const read = { ...list, seenAt: "2026-12-31" };
    expect(staleLists([read], new Date("2027-01-02T13:26:00Z"))).toEqual([]);
    expect(staleLists([{ ...read, newer: "https://odon.uy/2027.pdf" }], new Date("2027-01-02T13:26:00Z"))).toHaveLength(1);
    expect(staleLists([{ ...read, seenAt: "2027-03-01" }], new Date("2027-03-03T13:26:00Z"))).toEqual(["lista de la Facultad: la que usamos regía hasta el 2026-12-31"]);
    expect(staleLists([{ ...list, seenAt: "2026-11-01" }, { ...list, seenAt: null }], NOW)).toHaveLength(2);
  });
});
