import { describe, expect, it } from "vitest";
import { homesOf } from "../../classes/propertypanel/homes";

/** Equal adverts of one home or of one building: as `buildAgencies` gives their copies. */
const alike = (...ids: string[]) => ids.map(name => {
  const [source] = name.split(":") as [string];
  return { id: `rent:${name}`, source, operation: "rent" as const, page: name, agencyId: null as string | null, copies: ids.filter(other => !other.startsWith(`${source}:`)).map(other => `rent:${other}`) };
});
const count = (rows: Parameters<typeof homesOf>[0]): number => new Set(homesOf(rows).values()).size;

describe("which adverts are one home", () => {
  it("one advert on three portals", () => {
    expect([...homesOf(alike("infocasas:1", "elpais:1", "mercadolibre:1")).values()]).toEqual(Array.from({ length: 3 }, () => "rent:elpais:1"));
  });

  it("five equal flats stay five, whichever portal has a copy", () => {
    const flats = ["infocasas:1", "infocasas:2", "infocasas:3", "infocasas:4", "infocasas:5"];
    expect(count(alike(...flats))).toBe(5);
    for (const portal of ["elpais", "casasweb", "mercadolibre"]) expect(count(alike(...flats, `${portal}:1`)), portal).toBe(5);
    expect(count(alike(...flats, "elpais:1", "elpais:2", "mercadolibre:1"))).toBe(5);
  });

  it("the adverts the directory put on one page, never a rental with a sale", () => {
    const [a, b] = alike("infocasas:1", "infocasas:2") as [ReturnType<typeof alike>[number], ReturnType<typeof alike>[number]];
    expect(count([a, { ...b, page: a.page }])).toBe(1);
    expect(count([a, { ...b, page: a.page, operation: "sale" as unknown as "rent" }])).toBe(2);
  });

  it("ignores a copy that has no row", () => {
    expect(homesOf([{ ...alike("infocasas:1")[0]!, copies: ["rent:elpais:gone"] }])).toEqual(new Map([["rent:infocasas:1", "rent:infocasas:1"]]));
  });

  it("keeps the flats of a building apart when the directory paired them another way", () => {
    const ids = [1, 2, 3, 4, 5], rows = alike(...ids.map(i => `infocasas:${i}`), ...ids.map(i => `elpais:${i}`));
    // InfoCasas 1 is El País 2, 2 is 3… and 5 is 1.
    const paired = rows.map(row => ({ ...row, page: row.source === "elpais" ? row.page.split(":")[1]! : String((Number(row.page.split(":")[1]) % 5) + 1) }));
    expect(count(paired)).toBe(5);
  });

  it("gives one home to each of two agencies with the same flat, whatever the ids", () => {
    const owner: Record<string, string> = { "rent:infocasas:1": "alfa", "rent:infocasas:2": "beta", "rent:elpais:1": "beta", "rent:elpais:2": "alfa" };
    const rows = alike("infocasas:1", "infocasas:2", "elpais:1", "elpais:2").map(row => ({ ...row, agencyId: owner[row.id]! })), homes = homesOf(rows);
    for (const agency of ["alfa", "beta"]) expect(new Set(rows.filter(row => row.agencyId === agency).map(row => homes.get(row.id))).size, agency).toBe(1);
    expect(new Set(homes.values()).size).toBe(2);
  });
});
