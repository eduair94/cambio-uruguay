import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import {
  candidatesFromKingui,
  candidatesFromSnapshot,
  dueAcrossSources,
  dueCandidates,
  isDue,
  kinguiSnapshotUsable,
  montevideoDay,
  nearestDepartment,
} from "../../classes/bankosbrands/candidates";
import { brandPrompt } from "../../classes/bankosbrands/accept";
import { describeBrand, runBrands, type BrandOutcome } from "../../classes/bankosbrands/run";
import type { BankosBrandInfo, BrandCandidate } from "../../classes/bankosbrands/types";

const DAY = 86_400_000;
const now = new Date("2026-12-01T12:00:00Z");

const snapshot = {
  brands: {
    a: { brandId: "a", name: "Uno", categories: ["Farmacias"], keywords: [] },
    b: { brandId: "b", name: "Dos", categories: [], keywords: ["x"], instagram: "@dos" },
    c: { brandId: "c", name: "", categories: [] },
  },
  locations: {
    l1: { locationId: "l1", brandId: "a", location: { type: "Point", coordinates: [-56.16, -34.9] } },
    l2: { locationId: "l2", brandId: "b", location: { type: "Point", coordinates: [-54.95, -34.91] } },
    l3: { locationId: "l3", brandId: "b", location: { type: "Point", coordinates: [-56.17, -34.88] } },
  },
  bankBrands: {},
  brandLocations: { a: ["l1"], b: ["l2", "l3"] },
} as any;

describe("candidates", () => {
  it("orders by locations desc, skips nameless brands, derives departments", () => {
    const list = candidatesFromSnapshot(snapshot);
    expect(list.map((c) => c.brandId)).toEqual(["b", "a"]);
    expect(list[0]!.departments.sort()).toEqual(["Maldonado", "Montevideo"]);
    expect(list[0]!.bankosInstagram).toBe("@dos");
  });

  it("nearestDepartment refuses points far from Uruguay", () => {
    expect(nearestDepartment(-34.9, -56.16)).toBe("Montevideo");
    expect(nearestDepartment(-30.03, -51.2)).toBeNull(); // Porto Alegre
  });

  it("due: never seen first, then expired by status TTL", () => {
    expect(isDue(undefined, now)).toBe(true);
    expect(isDue({ brandId: "a", status: "ok", checkedAt: new Date(now.getTime() - 179 * DAY) }, now)).toBe(false);
    expect(isDue({ brandId: "a", status: "ok", checkedAt: new Date(now.getTime() - 181 * DAY) }, now)).toBe(true);
    expect(isDue({ brandId: "a", status: "not_found", checkedAt: new Date(now.getTime() - 30 * DAY) }, now)).toBe(false);
    expect(isDue({ brandId: "a", status: "error", checkedAt: new Date(now.getTime() - 15 * DAY) }, now)).toBe(true);
    const list = candidatesFromSnapshot(snapshot);
    const due = dueCandidates(list, [{ brandId: "b", status: "error", checkedAt: new Date(now.getTime() - 20 * DAY) }], now, 10);
    expect(due.map((c) => c.brandId)).toEqual(["a", "b"]);
    expect(dueCandidates(list, [], now, 1).length).toBe(1);
  });
});

describe("candidates from the second source (Tengui)", () => {
  const today = "2026-12-19";
  const mvd = { latitude: -34.9, longitude: -56.16 };
  const pde = { latitude: -34.91, longitude: -54.95 };
  const live = [{ endsAt: null }];
  const brands = [
    { id: "kingui-solo", name: "Sólo Tengui", category: "Gastronomía", subcategory: "Cafeterías", subcategories: ["Cafeterías", "Panaderías"], instagram: "@solotengui", points: [mvd, pde, mvd], offers: live },
    { id: "kingui-cruzada", name: "Uno", bankosBrandId: "a", points: [mvd], offers: live },
    { id: "kingui-vencida", name: "Vencida", points: [mvd], offers: [{ endsAt: "2026-12-18" }] },
    { id: "kingui-hoy", name: "Termina hoy", points: [], offers: [{ endsAt: "2026-12-19T00:00:00.000Z" }, { endsAt: "2026-01-01" }] },
    { id: "kingui-sin-ofertas", name: "Sin ofertas", points: [mvd], offers: [] },
    { id: "kingui-sin-nombre", name: "  ", points: [mvd], offers: live },
    { id: "otro-id", name: "Id ajeno", points: [mvd], offers: live },
    { id: "kingui-solo", name: "Repetida", points: [mvd], offers: live },
    { id: "kingui-web", name: "Web", category: "Otros", points: [{ latitude: null, longitude: null }], offers: [{}] },
  ];

  it("keeps only brands Bankos does not have, with a live offer, ordered by located stores", () => {
    const list = candidatesFromKingui(brands, new Set(["a", "b"]), today);
    expect(list.map((c) => c.brandId)).toEqual(["kingui-solo", "kingui-hoy", "kingui-web"]);
    const solo = list[0]!;
    expect(solo.locations).toBe(3);
    expect(solo.departments).toEqual(["Montevideo", "Maldonado"]);
    expect(solo.categories).toEqual(["Gastronomía", "Cafeterías", "Panaderías"]);
    expect(solo.bankosInstagram).toBe("@solotengui");
    expect(solo.keywords).toEqual([]);
  });

  it("never asks twice about a brand the cross already tied to Bankos", () => {
    const list = candidatesFromKingui(brands, new Set(), today);
    expect(list.some((c) => c.brandId === "kingui-cruzada")).toBe(false);
    // Un id de Tengui que ya está entre los de Bankos tampoco entra.
    expect(candidatesFromKingui(brands, new Set(["kingui-solo"]), today).some((c) => c.brandId === "kingui-solo")).toBe(false);
  });

  it("a brand without a located store is asked about without inventing a store count", () => {
    const web = candidatesFromKingui(brands, new Set(), today).find((c) => c.brandId === "kingui-web")!;
    expect(web.locations).toBe(0);
    expect(web.departments).toEqual([]);
    const prompt = brandPrompt(web);
    expect(prompt).not.toContain("0 local");
    expect(prompt).toContain("no le conoce un local");
    // Una marca con locales conserva la línea de siempre.
    expect(brandPrompt(candidatesFromSnapshot(snapshot)[0]!)).toContain("Tiene 2 local(es); zona aproximada:");
  });

  it("tolerates an empty or missing list", () => {
    expect(candidatesFromKingui(null, new Set(), today)).toEqual([]);
    expect(candidatesFromKingui([], new Set(), today)).toEqual([]);
  });

  it("Bankos brands go first, fresh and expired; the second source takes what is left", () => {
    const bankos = candidatesFromSnapshot(snapshot); // b, a
    const tengui = candidatesFromKingui(brands, new Set(["a", "b"]), today); // solo, hoy, web
    const stored = [
      { brandId: "b", status: "error" as const, checkedAt: new Date(now.getTime() - 20 * DAY) },
      { brandId: "kingui-solo", status: "ok" as const, checkedAt: new Date(now.getTime() - 10 * DAY) },
    ];
    expect(dueAcrossSources(bankos, tengui, stored, now, 10).map((c) => c.brandId)).toEqual(["a", "b", "kingui-hoy", "kingui-web"]);
    expect(dueAcrossSources(bankos, tengui, stored, now, 3).map((c) => c.brandId)).toEqual(["a", "b", "kingui-hoy"]);
    expect(dueAcrossSources(bankos, tengui, stored, now, 2).map((c) => c.brandId)).toEqual(["a", "b"]);
    expect(dueAcrossSources(bankos, tengui, stored, now, 1).map((c) => c.brandId)).toEqual(["a"]);
    expect(dueAcrossSources(bankos, [], stored, now, 10)).toEqual(dueCandidates(bankos, stored, now, 10));
  });

  it("an old or undated snapshot is not used", () => {
    expect(kinguiSnapshotUsable(new Date(now.getTime() - 13 * DAY), now)).toBe(true);
    expect(kinguiSnapshotUsable(new Date(now.getTime() - 15 * DAY).toISOString(), now)).toBe(false);
    expect(kinguiSnapshotUsable(null, now)).toBe(false);
    expect(kinguiSnapshotUsable("no es una fecha", now)).toBe(false);
  });

  it("the day is Uruguay's, not UTC's", () => {
    expect(montevideoDay(new Date("2026-12-19T02:30:00Z"))).toBe("2026-12-18");
    expect(montevideoDay(new Date("2026-12-19T03:30:00Z"))).toBe("2026-12-19");
  });
});

const candidate = (brandId: string): BrandCandidate => ({
  brandId,
  name: `Marca ${brandId}`,
  categories: [],
  keywords: [],
  locations: 1,
  departments: [],
  bankosInstagram: null,
});
const info = (brandId: string, status: BankosBrandInfo["status"] = "ok"): BankosBrandInfo => ({
  brandId,
  name: brandId,
  status,
  summary: status === "ok" ? "x" : null,
  description: null,
  tags: [],
  website: null,
  instagram: null,
  images: [],
  address: null,
  siteDescription: null,
  sources: [],
  confidence: null,
  model: "m",
  checkedAt: now,
});

describe("runBrands", () => {
  it("stops after three consecutive empty replies and never saves them", async () => {
    const saved: string[] = [];
    const outcomes: Record<string, BrandOutcome> = {
      "1": { info: info("1"), reason: "" },
      "2": { info: null, reason: "429" },
      "3": { info: null, reason: "429" },
      "4": { info: null, reason: "429" },
      "5": { info: info("5"), reason: "" },
    };
    const result = await runBrands(["1", "2", "3", "4", "5"].map(candidate), {
      concurrency: 1,
      describe: async (brand) => outcomes[brand.brandId]!,
      save: async (i) => {
        saved.push(i.brandId);
      },
    });
    expect(result.stoppedEarly).toBe(true);
    expect(saved).toEqual(["1"]);
    expect(result.noReply).toBe(3);
  });

  it("an answer between failures resets the streak", async () => {
    const seq = [null, null, info("ok"), null, null, info("ok2")];
    let i = 0;
    const result = await runBrands(seq.map((_, n) => candidate(String(n))), {
      concurrency: 1,
      describe: async () => ({ info: seq[i++] ?? null, reason: "" }),
      save: async () => {},
    });
    expect(result.stoppedEarly).toBe(false);
    expect(result.ok).toBe(2);
  });
});

describe("describeBrand", () => {
  it("a null Gemini reply yields no info (nothing stored)", async () => {
    const out = await describeBrand(candidate("x"), { ask: async () => null });
    expect(out.info).toBeNull();
  });

  it("keeps a domain-matching website when the site cannot be read, without images", async () => {
    const brand = { ...candidate("p"), name: "La Pasiva" };
    const answer = {
      found: true,
      summary: "Hamburguesería con locales en Montevideo.",
      description: null,
      tags: [],
      website: "https://lapasiva.com.uy",
      instagram: null,
      confidence: "high",
    };
    const out = await describeBrand(brand, {
      ask: async () => ({
        text: JSON.stringify(answer),
        sourceUris: ["https://lapasiva.com.uy/"],
        chunks: [{ web: { title: "lapasiva.com.uy" } }],
        resolvedByChunk: ["https://lapasiva.com.uy/"],
      }),
      fetcher: async () => null,
      now,
    });
    expect(out.info?.status).toBe("ok");
    expect(out.info?.website).toBe("https://lapasiva.com.uy/");
    expect(out.info?.images).toEqual([]);
  });
});

describe("deploy wiring", () => {
  const root = path.join(__dirname, "..", "..");
  it("is a pm2 app, in OTHER_APPS and in AGENTS.md", () => {
    const apps: Array<{ name: string; script: string; cron_restart?: string }> = require(path.join(root, "ecosystem.config.js")).apps;
    const app = apps.find((a) => a.name === "currency-bankos-brands");
    expect(app?.script).toBe("dist/sync_bankos_brands.js");
    expect(app?.cron_restart).toBe("49 1 * * *");
    expect(fs.readFileSync(path.join(root, "scripts", "deploy-backend.sh"), "utf8")).toMatch(/OTHER_APPS=\([^)]*\bcurrency-bankos-brands\b/);
    expect(fs.readFileSync(path.join(root, "AGENTS.md"), "utf8")).toContain("| currency-bankos-brands |");
  });
});
