// `assemble` (sync_computadoras.ts) is the whole catalogue build without network or database: a
// Facebook item the availability verdict says is sold, reserved or paused never becomes a row.
import { describe, expect, it } from "vitest";
import type { RawComputerListing } from "../../classes/computadoras/types";
// Imported, not run: `require.main !== module` here, so the job's own main() never starts.
import { readListings } from "../../classes/computadoras/catalog";
import { assemble, closedComputerRows } from "../../sync_computadoras";

let serial = 200000001;
const raw = (title: string, price: number, over: Partial<RawComputerListing> = {}): RawComputerListing => {
  const id = String(serial++);
  return { slug: `fb-${id}`, source: "facebook", sourceId: id, url: `https://www.facebook.com/marketplace/item/${id}/`, title, price, currency: "UYU", image: null, location: "Montevideo, Uruguay", category: null, condition: null, officialStore: false, sellerId: null, firstSeen: "2026-11-23", lastSeen: "2026-11-23", ...over };
};

const input = (raws: RawComputerListing[], unavailable: ReadonlyMap<string, unknown>) => ({
  now: new Date("2026-11-23T12:00:00Z"),
  fast: false,
  usdUyu: 40,
  raws,
  details: new Map(),
  newObservations: [],
  newOk: false,
  notebookRefs: {},
  previousParts: [],
  sources: [],
  previousMeta: null,
  unavailable,
});

describe("assemble y los avisos de Facebook no disponibles", () => {
  const listings = [raw("Tarjeta Gráfica - RTX 3060 12GB", 16000), raw("Gráfica RTX 3060 12GB poco uso", 15500), raw("RTX 3060 12gb impecable", 17000)];

  it("sin veredicto publica las tres", () => {
    const { rows } = assemble(input(listings, new Map()));
    expect(rows.map((row) => row.slug).sort()).toEqual(listings.map((listing) => listing.slug).sort());
  });

  it("la vendida no sale y las otras sí", () => {
    const sold = listings[1]!;
    const { rows, meta } = assemble(input(listings, new Map([[sold.sourceId, { state: "sold", since: null }]])));
    expect(rows.map((row) => row.slug)).not.toContain(sold.slug);
    expect(rows).toHaveLength(2);
    expect(meta.counts.facebook).toBe(2);
  });
});

describe("closedComputerRows", () => {
  it("builds only the closed ones, the same row a live one has, without an opportunity", () => {
    const live = [raw("Tarjeta Gráfica - RTX 3060 12GB", 16000), raw("Gráfica RTX 3060 12GB poco uso", 15500)];
    const sold = raw("RTX 3060 12gb impecable", 9000);
    const detail = { id: sold.sourceId, found: true, gone: true, description: "RTX 3060 de 12 GB", createdAt: "2026-11-01T10:00:00.000Z" } as never;
    const rows = closedComputerRows({ closed: [sold], details: new Map([[sold.sourceId, detail]]), photoReads: new Map(), live: readListings(live, new Map()), parts: [], notebookRefs: {}, usdUyu: 40 });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ slug: sold.slug, price: 9000, opportunity: null, detailRead: true, publishedAt: "2026-11-01T10:00:00.000Z" });
  });
});
