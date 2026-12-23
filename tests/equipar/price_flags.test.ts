import { describe, expect, it, vi } from "vitest";
import type { EquiparListingRow } from "../../classes/equipar/listings";
import { settlePriceFlags, settleStoredPriceFlags, type StoredPrice } from "../../classes/equipar/priceFlags";

const stored = (listingId: string, priceUyu: number, over: Partial<StoredPrice> = {}): StoredPrice => ({
  listingId,
  category: "sommier",
  variant: "2plazas",
  condition: "used",
  source: "facebook",
  price: priceUyu,
  currency: "UYU",
  priceUyu,
  suspect: false,
  priceFlag: null,
  ...over,
});
const row = (listingId: string, priceUyu: number, over: Partial<StoredPrice> = {}): EquiparListingRow =>
  stored(listingId, priceUyu, over) as unknown as EquiparListingRow;

/** What the daily run left: enough adverts for a band around $ 4.500. */
const market = Array.from({ length: 20 }, (_, index) => stored(`fb:m${index}`, 3_500 + index * 100));

describe("la marca de precio se decide contra el directorio entero", () => {
  it("una corrida horaria con dos avisos no puede desmarcar el que publica $ 12", () => {
    const { rows } = settlePriceFlags([row("fb:doce", 12), row("fb:bien", 4_000)], market);
    expect(rows.map(({ listingId, suspect, priceFlag }) => [listingId, suspect, priceFlag])).toEqual([
      ["fb:doce", true, "simbolico"],
      ["fb:bien", false, null],
    ]);
  });

  it("marca lo guardado que la corrida no volvió a leer, y sólo devuelve lo que cambia", () => {
    const { changes } = settlePriceFlags(
      [],
      [
        ...market,
        stored("fb:uno", 1),
        stored("fb:ya", 1, { suspect: true, priceFlag: "simbolico" }),
        // Marcado antes de que existiera el motivo: se completa.
        stored("fb:viejo", 1, { suspect: true, priceFlag: undefined }),
        // Una corrida corta lo había marcado y el mercado entero dice que es un precio.
        stored("fb:perdonado", 3_600, { suspect: true, priceFlag: "bajo" }),
      ]
    );
    expect(changes).toEqual([
      { listingId: "fb:uno", priceFlag: "simbolico" },
      { listingId: "fb:viejo", priceFlag: "simbolico" },
      { listingId: "fb:perdonado", priceFlag: null },
    ]);
  });

  it("un aviso leído ahora vale por su precio nuevo, no por el guardado", () => {
    const { rows, changes } = settlePriceFlags([row("fb:m0", 1)], market);
    expect(rows[0]!.priceFlag).toBe("simbolico");
    expect(changes).toEqual([]);
  });

  it("un ítem sin banda propia usa la de su categoría, y sólo para el 1/20 de la mediana", () => {
    const { rows } = settlePriceFlags(
      [row("fb:raro", 45, { variant: "king" }), row("fb:chico", 900, { variant: "king" })],
      market
    );
    expect(rows.map((item) => item.priceFlag)).toEqual(["simbolico", null]);
  });

  it("una moneda deducida no entra en la banda", () => {
    const deduced = Array.from({ length: 60 }, (_, index) => stored(`fb:d${index}`, 200_000, { currencyInferred: true }));
    const { rows } = settlePriceFlags([row("fb:bien", 4_000)], [...market, ...deduced]);
    expect(rows[0]!.suspect).toBe(false);
  });

  it("lee sólo lo vigente y disponible, y escribe sólo los cambios", async () => {
    const lean = vi.fn(async () => [...market, stored("fb:uno", 1)]);
    const find = vi.fn(() => ({ select: () => ({ lean }) }));
    const bulkWrite = vi.fn(async () => undefined);
    const result = await settleStoredPriceFlags({ find, bulkWrite } as any, [row("fb:bien", 4_000)], "2026-12-23");
    expect(find).toHaveBeenCalledWith({ lastSeen: { $gte: "2026-12-19" }, unavailable: null });
    expect(result.changed).toBe(1);
    expect(bulkWrite).toHaveBeenCalledWith(
      [{ updateOne: { filter: { listingId: "fb:uno" }, update: { $set: { suspect: true, priceFlag: "simbolico" } } } }],
      { ordered: false }
    );
  });
});
