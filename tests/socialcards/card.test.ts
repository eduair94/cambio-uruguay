import { describe, expect, it } from "vitest";
import { cardTitle, encodeCard, normalizeCard, signPayload, verifyCardFile, type SocialCard } from "../../classes/socialcards/card";

// The SAME vector is pinned in app/tests/unit/socialCards.test.ts. If one side changes how a card is
// encoded or signed and the other does not, one of the two tests fails instead of every image 404ing.
const VECTOR = {
  secret: "vector-secret",
  card: {
    v: 1,
    bg: "x-guia:contractor",
    k: "Guía",
    f: "Facturar como contractor tu mismo nominal es cobrar menos",
  } as SocialCard,
  payload:
    "eyJ2IjoxLCJiZyI6IngtZ3VpYTpjb250cmFjdG9yIiwiayI6Ikd1w61hIiwiZiI6IkZhY3R1cmFyIGNvbW8gY29udHJhY3RvciB0dSBtaXNtbyBub21pbmFsIGVzIGNvYnJhciBtZW5vcyJ9",
  sig: "DgcqGVHJZW_bNE5bS4Ni4O",
};

describe("social card URL", () => {
  it("encodes and signs exactly like the app", () => {
    expect(encodeCard(VECTOR.card)).toBe(VECTOR.payload);
    expect(signPayload(VECTOR.payload, VECTOR.secret)).toBe(VECTOR.sig);
  });

  it("verifies a good file and returns the card", () => {
    expect(verifyCardFile(`${VECTOR.payload}.${VECTOR.sig}.png`, VECTOR.secret)).toEqual(VECTOR.card);
  });

  it("refuses a tampered payload, a wrong signature and a missing secret", () => {
    const forged = encodeCard({ v: 1, t: "Dólar a $ 10", r: [["BROU", "$ 10"]] });
    expect(verifyCardFile(`${forged}.${VECTOR.sig}.png`, VECTOR.secret)).toBeNull();
    expect(verifyCardFile(`${VECTOR.payload}.${"A".repeat(22)}.png`, VECTOR.secret)).toBeNull();
    expect(verifyCardFile(`${VECTOR.payload}.${VECTOR.sig}.png`, undefined)).toBeNull();
    expect(verifyCardFile(`${VECTOR.payload}.${VECTOR.sig}.jpg`, VECTOR.secret)).toBeNull();
  });
});

describe("normalizeCard", () => {
  it("bounds every field and drops what the renderer cannot use", () => {
    const card = normalizeCard({
      v: 1,
      bg: "bad key with spaces",
      k: "x".repeat(200),
      t: "  Un   título  ",
      r: [["a", "1"], ["b"], ["c", "3", "dónde"], ["d", "4"], ["e", "5"]],
    });
    expect(card?.bg).toBeUndefined();
    expect(card?.k).toHaveLength(60);
    expect(card?.t).toBe("Un título");
    expect(card?.r).toEqual([["a", "1"], ["c", "3", "dónde"], ["d", "4"]]);
  });

  it("refuses an unknown version", () => {
    expect(normalizeCard({ v: 2, t: "x" })).toBeNull();
  });
});

describe("cardTitle", () => {
  it("prefers the card's own title, then the post's first sentence", () => {
    expect(cardTitle({ v: 1, t: "A", f: "C" })).toBe("A");
    expect(cardTitle({ v: 1, f: "C" })).toBe("C");
  });
});
