import { describe, expect, it } from "vitest";
import { fetchRequests, imagePrompt, requestHash, validScene } from "../../classes/socialcards/backgrounds";

describe("validScene", () => {
  it("keeps one drawable scene, flattened to one line", () => {
    expect(validScene("A kitchen table in Montevideo,\n  with a stack of bills and a mate.")).toBe(
      "A kitchen table in Montevideo, with a stack of bills and a mate."
    );
  });

  it("refuses what is too short to draw or too long to be one scene", () => {
    expect(validScene("A coin.")).toBeNull();
    expect(validScene("x ".repeat(400))).toBeNull();
    expect(validScene(undefined)).toBeNull();
  });

  it("refuses a scene made of writing or of money, which the model would have to letter", () => {
    // From the first dry run on the VPS (2026-11-28).
    expect(
      validScene(
        "A weathered chalkboard hangs outside a corner almacén in Ciudad Vieja, its price numbers in faded chalk unchanged for weeks."
      )
    ).toBeNull();
    expect(validScene("A wooden kitchen table with a loose bundle of banknotes held by a rubber band.")).toBeNull();
    expect(validScene("A shop window with a sign announcing a sale, morning light on the glass.")).toBeNull();
    expect(
      validScene("A worn wooden clock above an empty almacén counter at dusk, a chair pulled out from a table.")
    ).not.toBeNull();
  });
});

describe("imagePrompt", () => {
  it("always carries the house style and the exclusions", () => {
    const p = imagePrompt("A bus stop on the Rambla at dawn.");
    expect(p).toMatch(/intaglio engraving/);
    expect(p).toMatch(/left 45% is empty/);
    expect(p).toMatch(/no text, letters, digits/);
    expect(p).toContain("A bus stop on the Rambla at dawn.");
  });
});

describe("requestHash", () => {
  it("changes when the post changes and only then", () => {
    const a = requestHash({ key: "x-guia:a", text: "uno" });
    expect(requestHash({ key: "x-guia:a", text: "uno" })).toBe(a);
    expect(requestHash({ key: "x-guia:a", text: "dos" })).not.toBe(a);
    expect(requestHash({ key: "dato:dolar:0", scene: "A counter." })).not.toBe(a);
  });
});

describe("fetchRequests reintenta un fetch caído (CAMBIO-URUGUAY-BACKEND-2B)", () => {
  const okBody = { items: [{ key: "guide:abc", kind: "guide", text: "x" }] };
  const ok = () => new Response(JSON.stringify(okBody), { status: 200 });

  it("se recupera si el sitio vuelve antes del último intento", async () => {
    let calls = 0;
    const fake = (async () => {
      calls++;
      if (calls < 3) throw new TypeError("fetch failed");
      return ok();
    }) as unknown as typeof fetch;
    const items = await fetchRequests("https://x", [0, 0], fake);
    expect(calls).toBe(3);
    expect(items.map((i) => i.key)).toEqual(["guide:abc"]);
  });

  it("falla después del último intento", async () => {
    let calls = 0;
    const fake = (async () => {
      calls++;
      throw new TypeError("fetch failed");
    }) as unknown as typeof fetch;
    await expect(fetchRequests("https://x", [0, 0], fake)).rejects.toThrow("fetch failed");
    expect(calls).toBe(3);
  });

  it("no reintenta una respuesta HTTP de error", async () => {
    let calls = 0;
    const fake = (async () => {
      calls++;
      return new Response("no", { status: 500 });
    }) as unknown as typeof fetch;
    await expect(fetchRequests("https://x", [0, 0], fake)).rejects.toThrow("500");
    expect(calls).toBe(1);
  });
});
