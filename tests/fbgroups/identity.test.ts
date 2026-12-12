import { describe, expect, it } from "vitest";
import { authorKey, copyKeys, normalizedText, suspectByPhoto } from "../../classes/fbgroups/identity";

describe("authorKey", () => {
  it("is a stable 64-hex mark per token, and nothing without an id or a token", () => {
    const key = authorKey("700000000000001", "token-a");
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(authorKey("700000000000001", "token-a")).toBe(key);
    expect(authorKey("700000000000001", "token-b")).not.toBe(key);
    expect(authorKey(null, "token-a")).toBeNull();
    expect(authorKey("700000000000001", "")).toBeNull();
    // The raw id never shows through.
    expect(key).not.toContain("700000000000001");
  });
});

describe("normalizedText", () => {
  it("ignores case, accents, emojis, signs and spacing", () => {
    const a = normalizedText({ text: "🏠 Alquilo   APARTAMENTO, Pocitos!!", attachmentTitle: null });
    const b = normalizedText({ text: "alquilo apartamento pocitos", attachmentTitle: null });
    expect(a).toBe(b);
    expect(normalizedText({ text: "  🙂 ", attachmentTitle: null })).toBe("");
  });
});

describe("copyKeys", () => {
  const base = { authorKey: "k1", text: "Alquilo apartamento en Pocitos de dos dormitorios con garaje", attachmentTitle: null, priceText: null, marketplaceItemId: null };

  it("puts the Marketplace item first", () => {
    expect(copyKeys({ ...base, marketplaceItemId: "500000000000001" })[0]).toBe("item:500000000000001");
  });

  it("keys the author's text only when it is long enough to mean something", () => {
    expect(copyKeys(base).some(key => key.startsWith("at:k1:"))).toBe(true);
    expect(copyKeys({ ...base, text: "Disponible ya" }).some(key => key.startsWith("at:"))).toBe(false);
  });

  it("keys title and price together, per author", () => {
    const keys = copyKeys({ ...base, text: "", attachmentTitle: "Heladera no frost", priceText: "$U9.000" });
    expect(keys.some(key => key.startsWith("atp:k1:"))).toBe(true);
  });

  it("without an author only the item can join two posts", () => {
    expect(copyKeys({ ...base, authorKey: null, marketplaceItemId: "500000000000001", attachmentTitle: "x", priceText: "1" })).toEqual(["item:500000000000001"]);
  });

  it("the same text with other emojis gives the same key", () => {
    expect(copyKeys({ ...base, text: `✅ ${base.text} ✅` })).toEqual(copyKeys(base));
  });
});

describe("suspectByPhoto", () => {
  const others = [{ postId: "p9", authorKey: "k2", photoHashes: ["h1", "h2"] }, { postId: "p8", authorKey: "k1", photoHashes: ["h3"] }];
  it("points at another author's post with the same photo", () => {
    expect(suspectByPhoto(["h2"], "k1", others)).toBe("p9");
  });
  it("is not suspicious when the same author repeats a photo", () => {
    // Without an author key nobody can say the authors are the same: the shared photo is suspect.
    expect(suspectByPhoto(["h2"], null, [{ postId: "p8", authorKey: null, photoHashes: ["h2"] }])).toBe("p8");
    expect(suspectByPhoto(["h3"], "k1", others)).toBeNull();
    expect(suspectByPhoto(["zz"], "k1", others)).toBeNull();
  });
});
