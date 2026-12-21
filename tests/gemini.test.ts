import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

const post = vi.fn();
const get = vi.fn();
vi.mock("axios", () => ({ default: { post: (...a: unknown[]) => post(...a), get: (...a: unknown[]) => get(...a) } }));

import { askGrounded, askJSON, askJSONWithImages, askPlain, geminiConfigured, groundedHeadlines } from "../classes/gemini";

const reply = (text: string, chunks: unknown[], supports: unknown[] = []) => ({
  data: {
    candidates: [
      { content: { parts: [{ text }] }, groundingMetadata: { groundingChunks: chunks, groundingSupports: supports } },
    ],
  },
});

describe("classes/gemini", () => {
  beforeEach(() => {
    post.mockReset();
    get.mockReset();
    process.env.GEMINI_API_KEY = "k";
  });
  afterEach(() => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.NUXT_GEMINI_API_KEY;
  });

  it("is configured from GEMINI_API_KEY, and still from NUXT_GEMINI_API_KEY", () => {
    expect(geminiConfigured()).toBe(true);
    delete process.env.GEMINI_API_KEY;
    expect(geminiConfigured()).toBe(false);
    process.env.NUXT_GEMINI_API_KEY = "legacy";
    expect(geminiConfigured()).toBe(true);
  });

  it("strips additionalProperties from the schema at every level: Gemini answers 400 to it", async () => {
    post.mockResolvedValue({ data: { candidates: [{ content: { parts: [{ text: '{"match":1}' }] } }] } });
    const item = { type: "object", additionalProperties: false, properties: { a: { type: "string" } } };
    const schema = { type: "object", additionalProperties: false, required: ["match"], properties: { match: { type: "integer" }, list: { type: "array", items: item } } };
    expect(await askJSON("x", schema)).toEqual({ match: 1 });
    const sent = (post.mock.calls[0]![1] as any).generationConfig.responseSchema;
    expect(JSON.stringify(sent)).not.toContain("additionalProperties");
    expect(sent).toMatchObject({ required: ["match"], properties: { match: { type: "integer" }, list: { items: { properties: { a: { type: "string" } } } } } });
  });

  it("returns the text, the RESOLVED source uris, and the raw chunks/supports", async () => {
    post.mockResolvedValue(
      reply("hola", [{ web: { uri: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/A", title: "bcu.gub.uy" } }])
    );
    get.mockResolvedValue({ headers: { location: "https://www.bcu.gub.uy/tasas" }, status: 302 });

    const out = await askGrounded("p");

    expect(out!.text).toBe("hola");
    expect(out!.sourceUris).toEqual(["https://www.bcu.gub.uy/tasas"]); // never the wrapper
    expect(out!.chunks).toHaveLength(1);
  });

  it("builds headlines whose link is the RESOLVED url, and drops a chunk that never resolved", async () => {
    post.mockResolvedValue(
      reply(
        "El BCU subió la tasa.",
        [
          { web: { uri: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/A", title: "bcu.gub.uy" } },
          { web: { uri: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/B", title: "elpais.com.uy" } },
        ],
        [{ segment: { text: "El BCU subió la tasa.", endIndex: 20 }, groundingChunkIndices: [0] }]
      )
    );
    // A resolves; B answers 405 with no Location (Google's redirect endpoint does this routinely).
    get.mockImplementation((url: string) =>
      url.endsWith("/A")
        ? Promise.resolve({ headers: { location: "https://www.bcu.gub.uy/tasas" }, status: 302 })
        : Promise.resolve({ headers: {}, status: 405 })
    );

    const heads = groundedHeadlines((await askGrounded("p"))!);

    expect(heads).toHaveLength(1); // B is dropped, never published as a vertexaisearch link
    expect(heads[0]).toEqual({
      title: "El BCU subió la tasa.",
      source: "bcu.gub.uy",
      link: "https://www.bcu.gub.uy/tasas",
    });
  });

  it("never throws: no key, an HTTP error and an empty candidate are all null", async () => {
    delete process.env.GEMINI_API_KEY;
    expect(await askGrounded("p")).toBeNull();
    expect(await askPlain("p")).toBeNull();

    process.env.GEMINI_API_KEY = "k";
    post.mockRejectedValue(new Error("429"));
    expect(await askGrounded("p")).toBeNull();

    post.mockResolvedValue({ data: { candidates: [] } });
    expect(await askGrounded("p")).toBeNull();
  });

  it("askPlain sends NO google_search tool", async () => {
    post.mockResolvedValue(reply("resumen", []));
    expect(await askPlain("p")).toBe("resumen");
    expect(post.mock.calls[0]![1]).not.toHaveProperty("tools");
  });
});

describe("askJSON", () => {
  beforeEach(() => {
    post.mockReset();
    process.env.GEMINI_API_KEY = "k";
  });
  afterEach(() => {
    delete process.env.GEMINI_API_KEY;
  });

  it("sends the schema and the pinned model, and parses the JSON reply", async () => {
    post.mockResolvedValue({ data: { candidates: [{ content: { parts: [{ text: '{"items":[{"id":"a"}]}' }] } }] } });
    const out = await askJSON<{ items: Array<{ id: string }> }>("p", { type: "OBJECT" }, { system: "s", model: "gemini-3.5-flash-lite" });
    expect(out).toEqual({ items: [{ id: "a" }] });
    const [url, body] = post.mock.calls[0]!;
    expect(url).toContain("gemini-3.5-flash-lite:generateContent");
    expect(body.generationConfig.responseMimeType).toBe("application/json");
    expect(body.generationConfig.responseSchema).toEqual({ type: "OBJECT" });
    expect(body.systemInstruction.parts[0].text).toBe("s");
    expect(body).not.toHaveProperty("tools");
  });

  it("is null on bad JSON, on HTTP errors and without a key", async () => {
    post.mockResolvedValue({ data: { candidates: [{ content: { parts: [{ text: "{roto" }] } }] } });
    expect(await askJSON("p", {})).toBeNull();
    post.mockRejectedValue(Object.assign(new Error("400"), { response: { status: 400 } }));
    expect(await askJSON("p", {})).toBeNull();
    delete process.env.GEMINI_API_KEY;
    expect(await askJSON("p", {})).toBeNull();
  });
});

describe("askJSONWithImages", () => {
  beforeEach(() => {
    post.mockReset();
    process.env.GEMINI_API_KEY = "k";
  });
  afterEach(() => {
    delete process.env.GEMINI_API_KEY;
  });

  it("puts each image's label right before it, and sends none when there is no label", async () => {
    post.mockResolvedValue({ data: { candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] } });
    const image = (label?: string) => ({ data: Buffer.from("x"), mimeType: "image/jpeg", ...(label ? { label } : {}) });

    expect(await askJSONWithImages<{ ok: boolean }>("p", [image("Foto 0"), image("Foto 1")], { type: "object" })).toEqual({ ok: true });
    const parts = (call: number) => post.mock.calls[call][1].contents[0].parts.map((part: { text?: string }) => part.text ?? "<imagen>");
    expect(parts(0)).toEqual(["p", "Foto 0", "<imagen>", "Foto 1", "<imagen>"]);

    await askJSONWithImages("p", [image(), image()], { type: "object" });
    expect(parts(1)).toEqual(["p", "<imagen>", "<imagen>"]);
  });
});
