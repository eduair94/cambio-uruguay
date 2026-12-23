import { beforeEach, describe, expect, it, vi } from "vitest";

const deps = vi.hoisted(() => ({ optOuts: new Set<string>(), collections: new Map<string, any>() }));
vi.mock("../../classes/appdb", () => ({
  appConnection: () => ({ readyState: 1, collection: (name: string) => deps.collections.get(name) }),
  appModel: () => ({}),
}));
vi.mock("../../classes/autos/store", () => ({ loadContactOptOuts: async () => deps.optOuts }));

import { carContactHash } from "../../classes/autos/contacts/optout";
import { ADVERT_DIRECTORIES, computerCategory } from "../../classes/advertcontacts/directories";
import { mergedContact, refreshAdvertListings, saveAdvertContacts, withoutOptOuts } from "../../classes/advertcontacts/store";
import type { AdvertContact } from "../../classes/advertcontacts/extract";

const A = "+59899123456"; // invented numbers
const B = "+59898765432";
const contact = (extra: Partial<AdvertContact> = {}): AdvertContact => ({
  advertId: "fb:123456789", source: "facebook", url: "u", phone: A, phones: [A], observedAt: "2026-12-22T12:00:00.000Z", ...extra,
});

/** A collection that answers every find with `rows` and records what is written and asked. */
const fake = (rows: unknown[] = []) => {
  const calls = { writes: [] as any[], filters: [] as any[] };
  const cursor = { toArray: async () => rows };
  return { calls, find: (filter: unknown) => (calls.filters.push(filter), cursor), bulkWrite: async (ops: any[]) => void calls.writes.push(...ops) };
};

beforeEach(() => {
  deps.optOuts = new Set();
  deps.collections = new Map(ADVERT_DIRECTORIES.map((directory) => [directory.collection, fake()]));
});

describe("mergedContact", () => {
  it("stores a new contact and one that was only pending", () => {
    expect(mergedContact(undefined, contact())).toEqual(contact());
    expect(mergedContact({}, contact())).toEqual(contact());
  });
  it("writes nothing when the read adds nothing", () => {
    expect(mergedContact({ phones: [A, B], observedAt: "2026-12-22T09:00:00.000Z" }, contact())).toBeNull();
    expect(mergedContact({ phones: [A], observedAt: "2026-12-23T09:00:00.000Z" }, contact())).toBeNull();
  });
  it("never loses a number to a poorer read, and puts the latest first", () => {
    const later = mergedContact({ phones: [A, B], observedAt: "2026-12-20T09:00:00.000Z" }, contact({ phone: B, phones: [B] }));
    expect(later).toMatchObject({ phone: B, phones: [B, A], observedAt: "2026-12-22T12:00:00.000Z" });
    const sameDay = mergedContact({ phones: [A], observedAt: "2026-12-22T15:00:00.000Z" }, contact({ phone: B, phones: [B] }));
    expect(sameDay).toMatchObject({ phone: A, phones: [A, B], observedAt: "2026-12-22T15:00:00.000Z" });
  });
});

describe("opt-outs", () => {
  it("drops the number whose owner asked, and the contact when none is left", () => {
    const optOuts = new Set([carContactHash(A)]);
    expect(withoutOptOuts(contact({ phones: [A, B] }), optOuts)).toMatchObject({ phone: B, phones: [B] });
    expect(withoutOptOuts(contact(), optOuts)).toBeNull();
  });
});

describe("saveAdvertContacts", () => {
  it("writes only the differences and settles a pending advert", async () => {
    const collection = fake([{ advertId: "fb:123456789", phones: [A], observedAt: "2026-12-22T01:00:00.000Z" }]);
    deps.collections.set("advertcontacts", collection);
    expect(await saveAdvertContacts([contact(), contact({ advertId: "fb:223456789" })])).toBe(1);
    expect(collection.calls.writes).toHaveLength(1);
    expect(collection.calls.writes[0].updateOne).toMatchObject({
      filter: { advertId: "fb:223456789" }, update: { $set: { phone: A }, $unset: { pending: "" } }, upsert: true,
    });
  });
});

describe("refreshAdvertListings", () => {
  it("copies the advert's facts from the first directory that lists it, and only if they changed", async () => {
    const contacts = fake([{ advertId: "fb:123456789" }, { advertId: "ml:MLU55" }, { advertId: "fb:999999999", vertical: "equipar" }]);
    deps.collections.set("advertcontacts", contacts);
    const row = { listingId: "fb:123456789", title: "Tractor", price: 900, currency: "USD", condition: "used", category: "tractor-cortacesped", categoryLabel: "Tractor cortacésped", location: "Barra De Maldonado, Maldonado, Uruguay", lastSeen: "2026-12-22" };
    deps.collections.set("cortacespedlistings", fake([row]));
    deps.collections.set("equiparlistings", fake([{ ...row, categoryLabel: "Otro" }]));
    deps.collections.set("motocatalog", fake([{ key: "ml-MLU55", title: "Yumbo GS 125", price: 1200, currency: "USD", sellerType: "dealer", department: "Montevideo", lastSeen: "2026-12-22T10:00:00.000Z" }]));

    expect(await refreshAdvertListings()).toEqual({ contacts: 3, matched: 2, written: 2 });
    const written = Object.fromEntries(contacts.calls.writes.map((op) => [op.updateOne.filter.advertId, op.updateOne.update.$set]));
    expect(written["fb:123456789"]).toMatchObject({ vertical: "cortacesped", listing: { categoryLabel: "Tractor cortacésped", department: "Maldonado", condition: "used" } });
    expect(written["ml:MLU55"]).toMatchObject({ vertical: "motos", listing: { sellerType: "business", categoryLabel: "Moto" } });

    deps.collections.set("advertcontacts", fake(Object.entries(written).map(([advertId, set]) => ({ advertId, ...(set as object) }))));
    expect((await refreshAdvertListings()).written).toBe(0);
  });

  it("finds a rental by the advert inside the property", () => {
    const rentals = ADVERT_DIRECTORIES.find((directory) => directory.vertical === "alquileres")!;
    const id = rentals.idOf("fb:123456789")!;
    const row = { key: "montevideo-cordon-1abc", title: "Apto Cordón", department: "Montevideo", offers: [{ listingId: "facebook:1", price: 1 }, { listingId: id, price: 25000, currency: "UYU", lastSeen: "2026-12-22" }] };
    expect(rentals.facts(row, id)).toMatchObject({ title: "Apto Cordón", price: 25000, currency: "UYU", department: "Montevideo", propertyKey: "montevideo-cordon-1abc" });
    expect(rentals.projection).toHaveProperty("key", 1);
  });

  it("names what a computer advert really sells, and never calls the rest a computer", () => {
    expect(computerCategory('Macbook Pro 14" M3 Pro 36GB 512GB')[0]).toBe("computadora");
    expect(computerCategory("Mini PC Lenovo i3.")[0]).toBe("computadora");
    expect(computerCategory("Placa madre Asus Prime Z490-P")[0]).toBe("componente-pc");
    for (const title of ["Vendo Xbox one", "Figura zorro roronoa ONE PIECE", "2018 KIA SPORTAGE", null])
      expect(computerCategory(title)).toEqual(["otros", "Otros"]);
  });

  it("keeps a car the computer searches brought out of the products desk", async () => {
    const contacts = fake([{ advertId: "fb:123456789", vertical: "computadoras" }]);
    deps.collections.set("advertcontacts", contacts);
    const cards = ADVERT_DIRECTORIES.find((directory) => directory.collection === "carfbcards")!;
    deps.collections.set("computerlistings", fake([{ slug: "fb-123456789", title: "2018 KIA SPORTAGE" }]));
    deps.collections.set("carfbcards", fake([{ [cards.idField]: cards.idOf("fb:123456789"), card: { title: "2018 KIA SPORTAGE", city: "Montevideo" }, lastSeen: "2026-12-22" }]));
    await refreshAdvertListings();
    expect(contacts.calls.writes[0].updateOne.update.$set).toMatchObject({
      vertical: "autos", listing: { title: "2018 KIA SPORTAGE", category: "vehiculo", department: "Montevideo", lastSeen: "2026-12-22" },
    });
  });
});
