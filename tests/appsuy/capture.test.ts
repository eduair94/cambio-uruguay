import { describe, expect, it } from "vitest";
import { captureUrl, isBlankCapture, isStale, lacksShots, needsCapture, nextHealth, shotHash } from "../../classes/apps-uy/capture";
import type { AppUyShotMeta } from "../../classes/apps-uy/types";

const NOW = new Date("2026-12-10T12:00:00Z");
const shot = (capturedAt: string, alt = "Subtitio"): { shots: AppUyShotMeta[] } => ({
  shots: [{ kind: "desktop", hash: "abc", w: 1280, h: 800, capturedAt, alt }],
});

describe("needsCapture", () => {
  it("sin captura de ese tipo, sí", () => {
    expect(needsCapture({ shots: [] }, "desktop", "Subtitio", NOW)).toBe(true);
    expect(needsCapture(shot("2026-12-08T00:00:00Z"), "mobile", "Subtitio", NOW)).toBe(true);
  });
  it("con más de 30 días, sí", () => {
    expect(needsCapture(shot("2026-11-09T00:00:00Z"), "desktop", "Subtitio", NOW)).toBe(true);
  });
  it("si la web cambió de título, sí", () => {
    expect(needsCapture(shot("2026-12-08T00:00:00Z"), "desktop", "Subtitio — nuevo", NOW)).toBe(true);
  });
  it("reciente y con el mismo título, no", () => {
    expect(needsCapture(shot("2026-12-05T00:00:00Z"), "desktop", "Subtitio", NOW)).toBe(false);
    expect(needsCapture(shot("2026-12-05T00:00:00Z"), "desktop", null, NOW)).toBe(false);
  });
});

describe("isBlankCapture", () => {
  it("poco peso o un desafío anti-bot no sirven", () => {
    expect(isBlankCapture(5000, "Subtitio")).toBe(true);
    expect(isBlankCapture(90000, "Just a moment...")).toBe(true);
    expect(isBlankCapture(90000, "Attention Required! | Cloudflare")).toBe(true);
    expect(isBlankCapture(10000, "Your browser is not supported (406)")).toBe(true);
  });
  it("una página real sirve", () => {
    expect(isBlankCapture(90000, "Subtitio")).toBe(false);
  });
});

describe("nextHealth / isStale", () => {
  it("downSince se fija al primer fallo, se conserva y se limpia al éxito", () => {
    const a = nextHealth(null, false, 503, "2026-12-01T00:00:00Z");
    expect(a.downSince).toBe("2026-12-01T00:00:00Z");
    const b = nextHealth(a, false, 0, "2026-12-08T00:00:00Z");
    expect(b.downSince).toBe("2026-12-01T00:00:00Z");
    const c = nextHealth(b, true, 200, "2026-12-15T00:00:00Z");
    expect(c.downSince).toBeNull();
    expect(c.ok).toBe(true);
  });
  it("caída 15 días es vieja; 13, no", () => {
    expect(isStale({ checkedAt: null, ok: false, status: 503, downSince: "2026-11-25T11:00:00Z" }, NOW)).toBe(true);
    expect(isStale({ checkedAt: null, ok: false, status: 503, downSince: "2026-11-27T12:00:00Z" }, NOW)).toBe(false);
    expect(isStale(null, NOW)).toBe(false);
  });
});

describe("shotHash", () => {
  it("12 caracteres hex, estable y distinto por contenido", () => {
    const h = shotHash(Buffer.from("a"));
    expect(h).toMatch(/^[0-9a-f]{12}$/);
    expect(shotHash(Buffer.from("a"))).toBe(h);
    expect(shotHash(Buffer.from("b"))).not.toBe(h);
  });
});

describe("captureUrl", () => {
  it("la web propia primero", () => {
    expect(captureUrl({ url: "https://bigu.ai/uy/", android: { id: "a.b" } })).toBe("https://bigu.ai/uy/");
  });
  it("sin web, la ficha de Google Play y después la del App Store", () => {
    expect(captureUrl({ android: { id: "com.martin.kidsscreentimer" }, ios: { id: "123456789" } })).toBe(
      "https://play.google.com/store/apps/details?id=com.martin.kidsscreentimer&hl=es&gl=UY",
    );
    expect(captureUrl({ ios: { id: "123456789" } })).toBe("https://apps.apple.com/uy/app/id123456789");
  });
  it("sin nada que abrir, null", () => {
    expect(captureUrl({})).toBeNull();
  });
});

describe("lacksShots", () => {
  it("una ficha nueva sin captura, sí", () => {
    expect(lacksShots({ shots: [], listedAt: "2026-12-09T00:00:00Z" }, NOW)).toBe(true);
  });
  it("le falta una de las dos (la de celular falló), sí", () => {
    expect(lacksShots({ ...shot("2026-12-08T00:00:00Z"), listedAt: "2026-12-09T00:00:00Z" }, NOW)).toBe(true);
  });
  it("con las dos, no", () => {
    const both = [...shot("2026-12-08T00:00:00Z").shots, { ...shot("2026-12-08T00:00:00Z").shots[0], kind: "mobile" as const }];
    expect(lacksShots({ shots: both, listedAt: "2026-12-09T00:00:00Z" }, NOW)).toBe(false);
  });
  it("sumada hace más de 30 días, espera al semanal", () => {
    expect(lacksShots({ shots: [], listedAt: "2026-11-01T00:00:00Z" }, NOW)).toBe(false);
  });
});

describe("juegos con ficha en Steam", () => {
  it("no se capturan: su imagen es la de la tienda", () => {
    const game = { shots: [], listedAt: "2026-12-09T00:00:00Z", steam: { id: "246420" } };
    expect(lacksShots(game, NOW)).toBe(false);
    expect(needsCapture(game, "desktop", "Kingdom Rush", NOW)).toBe(false);
    expect(lacksShots({ ...game, steam: undefined }, NOW)).toBe(true);
  });
});
