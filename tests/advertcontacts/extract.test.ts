import { describe, expect, it } from "vitest";
import { contactOf, facebookAdvertId, facebookTitleContacts, observedIso, phonesOf } from "../../classes/advertcontacts/extract";
import { cleanedDescription, mergeContacts, STORED_TEXTS } from "../../classes/advertcontacts/stored";
import { publicTitle } from "../../classes/publicText";

// Every number here is invented.
const now = new Date("2026-12-22T20:00:00.000Z");
const keycaps = (digits: string) => [...digits].map((digit) => `${digit}\uFE0F\u20E3`).join("");
const bold = (digits: string) => [...digits].map((digit) => String.fromCodePoint(0x1d7ec + Number(digit))).join("");

describe("phonesOf", () => {
  it.each([
    ["Juego de comedor. Interesados al cel 099123456. PINAMAR", ["+59899123456"]],
    [`Máquina cortacésped ${keycaps("099123456")}`, ["+59899123456"]],
    [`Heladera ${bold("098765432")}`, ["+59898765432"]],
    ["Lavarropas 6 kg, 1200 rpm, modelo 24500000", []],
    ["", []],
  ])("%s", (text, phones) => expect(phonesOf(text)).toEqual(phones));

  it("keeps the number that the public title drops", () => {
    const title = "Bordeadora Husqvarna. Whatsapp 099 123 456";
    expect(publicTitle(title)).toBe("Bordeadora Husqvarna");
    expect(phonesOf(title)).toEqual(["+59899123456"]);
  });
});

describe("contactOf", () => {
  const advert = { advertId: "fb:123456789", source: "facebook" as const, url: "https://x/", observedAt: "2026-12-22" };
  it("joins the numbers of every text once, the title's first", () => {
    expect(contactOf({ ...advert, texts: ["Mesa 099123456", "Llamar al 099123456 o 098765432", null] }, now)).toEqual({
      advertId: "fb:123456789", source: "facebook", url: "https://x/", phone: "+59899123456",
      phones: ["+59899123456", "+59898765432"], observedAt: "2026-12-22T12:00:00.000Z",
    });
  });
  it("is null without a number", () => expect(contactOf({ ...advert, texts: ["Mesa de roble"] }, now)).toBeNull());
  it("never dates a read in the future", () => {
    expect(observedIso("2026-12-22", new Date("2026-12-22T03:00:00.000Z"))).toBe("2026-12-22T03:00:00.000Z");
    expect(observedIso("", now)).toBe(now.toISOString());
  });
});

describe("facebookTitleContacts", () => {
  it("reads Marketplace rows only", () => {
    const title = "Sofá, cel 099123456";
    const found = facebookTitleContacts([
      { listingId: "fb:123456789", source: "facebook", title, observedAt: "2026-12-22T10:00:00.000Z" },
      { listingId: "store:x:1", source: "store", title },
      { listingId: "fb:223456789", source: "facebook", title: "Sofá" },
    ], now);
    expect(found.map((contact) => contact.advertId)).toEqual(["fb:123456789"]);
    expect(found[0]!.url).toBe("https://www.facebook.com/marketplace/item/123456789/");
  });
  it("reads the three spellings of a Marketplace id", () => {
    for (const id of ["fb:123456789", "fb-123456789", "facebook:123456789"]) expect(facebookAdvertId(id)).toBe("fb:123456789");
    expect(facebookAdvertId("ml:MLU1")).toBeNull();
  });
});

describe("stored texts", () => {
  const read = (collection: string, row: Record<string, unknown>) => STORED_TEXTS.find((item) => item.collection === collection)!.read(row);
  it("identifies the same advert from any collection", () => {
    expect(read("fbitemphotos", { id: "123456789", title: "a", description: "b", readAt: "2026-12-20" })?.advertId).toBe("fb:123456789");
    expect(read("computerlistings", { source: "facebook", sourceId: "123456789", title: "a" })?.advertId).toBe("fb:123456789");
    expect(read("computerlistings", { source: "mercadolibre", slug: "ml-MLU55", url: "https://ml/", title: "a" })?.advertId).toBe("ml:MLU55");
    expect(read("motolistings", { key: "ml-MLU55", listing: { permalink: "https://ml/", title: "a" }, detail: { description: "b" } })?.texts).toEqual(["a", "b"]);
    expect(read("motolistings", { key: "ml-MLU55", listing: {} })).toBeNull();
  });
  it("joins what two texts say about one advert", () => {
    const base = { advertId: "fb:1", source: "facebook" as const, url: "u" };
    expect(mergeContacts([
      { ...base, phone: "+59899123456", phones: ["+59899123456"], observedAt: "2026-12-20T12:00:00.000Z" },
      { ...base, phone: "+59898765432", phones: ["+59898765432"], observedAt: "2026-12-21T12:00:00.000Z" },
    ])).toEqual([{ ...base, phone: "+59899123456", phones: ["+59899123456", "+59898765432"], observedAt: "2026-12-21T12:00:00.000Z" }]);
  });
  it("cleans a stored description once, and leaves clean ones alone", () => {
    const clean = cleanedDescription(`Impecable. Consultas ${bold("099123456")}`);
    expect(clean).not.toBeNull();
    expect(phonesOf(clean)).toEqual([]);
    expect(cleanedDescription(clean)).toBeNull();
    expect(cleanedDescription("2 dormitorios, 60 m², $ 25.000")).toBeNull();
  });
});
