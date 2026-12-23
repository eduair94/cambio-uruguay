import { describe, expect, it } from "vitest";
import type { AppUy, AppUyInput } from "../../classes/apps-uy/types";
import { planUpsert } from "../../classes/apps-uy/upsert";

const input = (): AppUyInput => ({
  slug: "subtitio",
  status: "published",
  name: "Subtitio",
  url: "https://subtitio.com/",
  platforms: ["web"],
  category: "herramientas",
  summary: "Traduce y sincroniza subtítulos de videos con inteligencia artificial, desde el navegador.",
  tagline: "que traduce subtítulos con IA",
  howItWorks: [
    { title: "Subí el video", text: "Se sube el archivo." },
    { title: "Elegí el idioma", text: "Se elige el idioma." },
    { title: "Descargá", text: "Se descarga el subtítulo." },
  ],
  features: ["Uno.", "Dos.", "Tres."],
  audience: "Para quien sube videos y quiere subtítulos.",
  priceKind: null,
  uruguayBy: "hilo",
  origin: "Su web no dice de dónde es; llegó por el hilo de r/CharruaDevs.",
  faq: [],
  sources: [{ label: "Web", url: "https://subtitio.com/", readAt: "2026-12-01" }],
  verifiedAt: "2026-12-01",
});

describe("planUpsert", () => {
  it("una alta nueva fecha el alta y abre el historial", () => {
    const { doc, changed } = planUpsert(null, input(), "2026-12-01T10:00:00Z", "script");
    expect(changed).toEqual(["alta"]);
    expect(doc.listedAt).toBe("2026-12-01T10:00:00Z");
    expect(doc.history).toHaveLength(1);
    expect(doc.shots).toEqual([]);
    expect(doc.health.downSince).toBeNull();
  });

  it("una edición conserva alta, capturas y salud, y anota sólo lo que cambió", () => {
    const first = planUpsert(null, input(), "2026-12-01T10:00:00Z", "script").doc;
    const existing: AppUy = {
      ...first,
      shots: [{ kind: "desktop", hash: "abc", w: 1280, h: 800, capturedAt: "2026-12-02", alt: "Subtitio" }],
      health: { checkedAt: "2026-12-02", ok: true, status: 200, downSince: null },
    };
    const edited = { ...input(), summary: "Traduce subtítulos de videos con inteligencia artificial, desde el navegador y gratis." };
    const { doc, changed } = planUpsert(existing, edited, "2026-12-03T10:00:00Z", "script");
    expect(changed).toEqual(["summary"]);
    expect(doc.listedAt).toBe("2026-12-01T10:00:00Z");
    expect(doc.updatedAt).toBe("2026-12-03T10:00:00Z");
    expect(doc.shots).toHaveLength(1);
    expect(doc.health.ok).toBe(true);
    expect(doc.history.at(-1)?.fields).toEqual(["summary"]);
  });

  it("sin cambios no hay nada que escribir", () => {
    const existing = planUpsert(null, input(), "2026-12-01T10:00:00Z", "script").doc;
    const { doc, changed } = planUpsert(existing, input(), "2026-12-05T10:00:00Z", "script");
    expect(changed).toEqual([]);
    expect(doc.updatedAt).toBe("2026-12-01T10:00:00Z");
    expect(doc.history).toHaveLength(1);
  });

  it("el historial guarda las últimas 20 ediciones", () => {
    let doc = planUpsert(null, input(), "2026-12-01T00:00:00Z", "script").doc;
    for (let i = 0; i < 25; i++) {
      doc = planUpsert(doc, { ...input(), tagline: `que traduce subtítulos con IA ${i}` }, `2026-12-02T00:00:${String(i).padStart(2, "0")}Z`, "script").doc;
    }
    expect(doc.history).toHaveLength(20);
  });

  it("lo leído de Steam sigue al juego enlazado: se conserva con el mismo id y se borra si cambia", () => {
    const game = { ...input(), steam: { id: "246420" } };
    const steamInfo = { state: "disponible", listPriceUyu: 142 } as unknown as AppUy["steamInfo"];
    const existing: AppUy = { ...planUpsert(null, game, "2026-12-01T10:00:00Z", "script").doc, steamInfo };
    expect(planUpsert(existing, { ...game, name: "Otro" }, "2026-12-03T10:00:00Z", "script").doc.steamInfo).toEqual(steamInfo);
    expect(planUpsert(existing, { ...game, steam: { id: "1" } }, "2026-12-03T10:00:00Z", "script").doc.steamInfo).toBeNull();
  });
});
