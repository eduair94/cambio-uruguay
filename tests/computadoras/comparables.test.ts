// The adverts behind each median (`computercomparables`): the list a reader opens has to be the very
// sample the number was computed with, so count and median are checked against the row and the table.
import { describe, expect, it } from "vitest";
import { usedPartSamples } from "../../classes/computadoras/parts";
import type { RawComputerListing } from "../../classes/computadoras/types";
import { assemble } from "../../sync_computadoras";

let serial = 300000001;
const facebook = (title: string, price: number, over: Partial<RawComputerListing> = {}): RawComputerListing => {
  const id = String(serial++);
  return { slug: `fb-${id}`, source: "facebook", sourceId: id, url: `https://www.facebook.com/marketplace/item/${id}/`, title, price, currency: "UYU", image: null, location: "Montevideo, Uruguay", category: null, condition: null, officialStore: false, sellerId: null, firstSeen: "2026-12-20", lastSeen: "2026-12-24", ...over };
};
const ml = (title: string, price: number): RawComputerListing => {
  const id = `MLU${serial++}`;
  return { slug: `ml-${id}`, source: "mercadolibre", sourceId: id, url: `https://articulo.mercadolibre.com.uy/${id}`, title, price, currency: "USD", image: null, location: null, category: "MLU1652", condition: "Usado", officialStore: false, sellerId: "ml:unknown", firstSeen: "2026-12-20", lastSeen: "2026-12-24" };
};
const run = (raws: RawComputerListing[]) =>
  assemble({ now: new Date("2026-12-24T12:00:00Z"), fast: false, usdUyu: 40, raws, details: new Map(), newObservations: [], newOk: false, notebookRefs: {}, previousParts: [], sources: [], previousMeta: null, unavailable: new Map() });

describe("los avisos detrás de la mediana de una pieza usada", () => {
  const cards = [7000, 7600, 7900, 8000, 8200, 9000].map((price) => facebook("Procesador AMD Ryzen 5 5600X", price));
  const { rows, parts, comparables } = run(cards);

  it("cada fila nombra su grupo, y el grupo tiene los avisos y la mediana de la tabla", () => {
    const row = rows.find((entry) => entry.slug === cards[0]!.slug)!;
    const { usedSlug, usedN, usedUsd } = row.valuation!.parts[0]!;
    const group = comparables.find((entry) => entry.id === usedSlug)!;
    const used = parts.find((entry) => entry.slug === usedSlug)!.used!;
    expect(group).toMatchObject({ n: usedN, medianUsd: usedUsd });
    expect(group).toMatchObject({ n: used.n, medianUsd: used.medianUsd });
    expect(group.items).toHaveLength(used.n);
    expect(group.label).toMatch(/5600X usada$/);
  });

  it("van del más barato al más caro, con lo que pide cada uno en su moneda", () => {
    const [group] = comparables;
    const prices = group!.items.map((item) => item.priceUsd);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    expect(group!.items[0]).toMatchObject({ slug: cards[0]!.slug, price: 7000, currency: "UYU", priceUsd: 175, department: "Montevideo" });
  });

  it("el título de la lista es el publicado: sin el teléfono del vendedor", () => {
    const withPhone = facebook("Procesador AMD Ryzen 5 5600X llamar 099 123 456", 7800);
    const text = JSON.stringify(run([...cards, withPhone]).comparables);
    expect(text).toContain(withPhone.slug);
    expect(text).not.toMatch(/099\s?123\s?456/);
  });
});

describe("los avisos detrás de la mediana de las máquinas iguales", () => {
  const macs = [1000, 1050, 1100, 1049, 990, 1080, 700].map((price) => ml("Macbook Air M2 2022 13,6 8gb Ram 256gb Ssd", price));
  const { rows, comparables } = run(macs);

  it("el grupo cuenta los mismos avisos que la fila", () => {
    const row = rows.find((entry) => entry.price === 700)!;
    const group = comparables.find((entry) => entry.id === row.comparables!.id)!;
    expect(group).toMatchObject({ label: row.comparables!.label, medianUsd: row.comparables!.medianUsd, n: row.comparables!.n });
    expect(group.items).toHaveLength(row.comparables!.n);
  });

  it("un grupo se guarda una vez, no una por fila", () => {
    expect(new Set(comparables.map((entry) => entry.id)).size).toBe(comparables.length);
  });
});

describe("usedPartSamples", () => {
  it("una identidad con dos avisos no publica mediana ni lista", () => {
    const observation = (priceUsd: number) => ({ slug: "cpu:x", role: "cpu" as const, label: "x", facts: {}, condition: "used" as const, priceUsd, sellerId: String(priceUsd), title: "x", url: "https://x", image: null });
    expect(usedPartSamples([observation(100), observation(110)]).size).toBe(0);
    expect(usedPartSamples([observation(100), observation(110), observation(120)]).get("cpu:x")).toHaveLength(3);
  });
});
