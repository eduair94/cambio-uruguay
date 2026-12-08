import { describe, expect, it } from "vitest";
import { facebookItemFromTexts, facebookItemGone, facebookItemNode, facebookItemState } from "../../classes/facebook/item";

const ID = "1329047755356899";
const photo = (name: string, extra = "") => ({
  image: { uri: `https://scontent.fmvd1-1.fna.fbcdn.net/v/t45/${name}.jpg?stp=dst-jpg_s960x960&oh=x${extra}`, width: 960, height: 720 },
});

// The page splits the listing node across documents, as Facebook streams it.
const texts = [
  JSON.stringify({
    data: { viewer: { marketplace_product_details_page: { target: { id: ID, marketplace_listing_title: "Tractor cortacésped", listing_price: { amount: "45000" }, is_sold: false } } } },
  }),
  [
    `for (;;);${JSON.stringify({ data: { node: { id: ID, listing_photos: [photo("a"), photo("b"), photo("a", "&dup=1")], redacted_description: { text: "Anda perfecto, motor Briggs." } } } })}`,
    JSON.stringify({
      data: {
        x: {
          id: ID,
          attribute_data: [
            { attribute_name: "Estado", value: "used_like_new", label: "Usado - Como nuevo" },
            { attribute_name: "Marca", value: "", label: "Husqvarna" },
          ],
        },
      },
    }),
  ].join("\n"),
  // The seller node does not carry the item's id and is never read.
  JSON.stringify({ data: { seller: { id: "999999999", name: "Persona", marketplace_listing_title: "otra" } } }),
];

describe("facebookItemNode", () => {
  it("merges the parts of the listing node in document order", () => {
    const node = facebookItemNode(ID, texts);
    expect(node?.marketplace_listing_title).toBe("Tractor cortacésped");
    expect(node?.listing_photos).toHaveLength(3);
    expect(node?.attribute_data).toHaveLength(2);
  });
  it("ignores a stub that carries only the id", () => {
    expect(facebookItemNode(ID, [JSON.stringify({ a: { id: ID, __typename: "X" } })])).toBeNull();
  });
});

describe("facebookItemFromTexts", () => {
  const item = facebookItemFromTexts(ID, texts, "2026-12-07T10:00:00.000Z");
  it("reads every photo once, in order", () => {
    expect(item.found).toBe(true);
    expect(item.photos.map(entry => entry.uri.split("?")[0]!.split("/").pop())).toEqual(["a.jpg", "b.jpg"]);
    expect(item.photos[0]).toMatchObject({ width: 960, height: 720 });
  });
  it("reads the condition and the attributes", () => {
    expect(item.condition).toBe("used_like_new");
    expect(item.conditionLabel).toBe("Usado - Como nuevo");
    expect(item.attributes.find(attribute => attribute.name === "Marca")?.label).toBe("Husqvarna");
  });
  it("keeps the description raw (callers sanitize)", () => {
    expect(item.description).toBe("Anda perfecto, motor Briggs.");
  });
  it("is not found when the page carried no listing", () => {
    const empty = facebookItemFromTexts(ID, ["<html></html>"], "2026-12-07T10:00:00.000Z");
    expect(empty.found).toBe(false);
    expect(facebookItemGone(empty)).toBe(false);
  });
  it("is gone when sold, pending, paused or hidden", () => {
    expect(facebookItemGone(item)).toBe(false);
    expect(facebookItemGone({ ...item, isSold: true })).toBe(true);
    expect(facebookItemGone({ ...item, isPending: true })).toBe(true);
    expect(facebookItemGone({ ...item, isLive: false })).toBe(true);
    expect(facebookItemGone({ ...item, isHidden: true })).toBe(true);
  });
  it("maps the four flags to a state, sold first", () => {
    const base = { found: true, isSold: false, isPending: false, isLive: true, isHidden: false };
    expect(facebookItemState({ ...base, isSold: true, isPending: true })).toBe("sold");
    expect(facebookItemState({ ...base, isPending: true })).toBe("reserved");
    expect(facebookItemState({ ...base, isLive: false })).toBe("paused");
    expect(facebookItemState({ ...base, isHidden: true })).toBe("paused");
    expect(facebookItemState(base)).toBe("live");
    expect(facebookItemState({ ...base, found: false, isSold: true })).toBeNull();
  });
  it("refuses a photo that is not https", () => {
    const odd = facebookItemFromTexts(ID, [JSON.stringify({ id: ID, listing_photos: [{ image: { uri: "http://x.fbcdn.net/a.jpg" } }] })], "2026-12-07T10:00:00.000Z");
    expect(odd.photos).toEqual([]);
  });
});
