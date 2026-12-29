import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { dueSteamIds, freeSlug, gameSlug, levelsOf, officialDoc, type OfficialGame } from "../../classes/pcgames/build";
import official from "../../classes/pcgames/official.json";
import { gameNeed, needIsComparable, requirementFields } from "../../classes/pcgames/requirements";
import { parseSteamDetails } from "../../classes/pcgames/steam";
import type { RequirementFields } from "../../classes/pcgames/types";

const ROOT = path.join(__dirname, "../..");
const fields = (gpu: string | null, cpu: string | null = null, ram = "8 GB RAM", notes: string | null = null): RequirementFields => ({ cpu, gpu, ram, storage: null, notes });
const gpu = (text: string) => gameNeed(fields(text))!.gpu;
const cpu = (text: string) => gameNeed(fields(null, text))!.cpu;

// Textos literales de las fichas de Steam leídas el 28/12/2026.
const REQUIEM =
  '<strong>Minimum:</strong><br><ul class="bb_ul"><li>Requires a 64-bit processor and operating system<br></li><li><strong>OS:</strong> Windows 11<br></li><li><strong>Processor:</strong> Intel corei5-8500 / AMD Ryzen 5 3500<br></li><li><strong>Memory:</strong> 16 GB RAM<br></li><li><strong>Graphics:</strong> GeForce GTX 1660 6GB / Radeon RX 5500 XT 8GB<br></li></ul>';

describe("los requisitos de un juego", () => {
  it("lee los renglones de la ficha de Steam", () => {
    expect(requirementFields(REQUIEM)).toEqual({ cpu: "Intel corei5-8500 / AMD Ryzen 5 3500", gpu: "GeForce GTX 1660 6GB / Radeon RX 5500 XT 8GB", ram: "16 GB RAM", storage: null, notes: null });
    expect(requirementFields("")).toBeNull();
    expect(requirementFields(undefined)).toBeNull();
  });

  it("entre alternativas manda la menor, y la memoria es la menor que escribe", () => {
    const need = gameNeed(requirementFields(REQUIEM))!;
    expect(need).toMatchObject({ vramGb: 6, ramGb: 16, rt: false });
    expect(need.gpu).toBe(gpu("Radeon RX 5500 XT"));
    expect(need.cpu).toBe(cpu("Intel Core i5-8500"));
  });

  it("entiende cómo lo escriben los editores", () => {
    expect(gpu("Nvidia RTX 2080/3070")).toBe(gpu("GeForce RTX 2080"));
    expect(gpu("a 2070/2060super/1080ti or greater")).toBe(gpu("GeForce RTX 2060 Super"));
    expect(gpu("NVIDIA GeForce 470 GTX or AMD Radeon 6870 HD")).toBe(gpu("GeForce GTX 470"));
    expect(cpu("Intel CoreTM2 Duo 2.4 Ghz or better")).toBe(cpu("Core 2 Duo"));
    expect(cpu("6th Generation Intel Core i5")).toBe(cpu("Intel Core i5 6th generation"));
    expect(cpu("Intel i7 4790 @4Ghz - AMD Ryzen 5 1600 @3.6Ghz")).toBe(cpu("Intel Core i7-4790"));
    expect(gameNeed(fields(null, null, "4096 MB RAM"))!.ramGb).toBe(4);
  });

  it("lo que no nombra un modelo no se inventa", () => {
    expect(gameNeed(fields("Graphics card with DX10 (shader model 4.0) capabilities", "2 GHz Dual Core"))).toMatchObject({ cpu: null, gpu: null, vramGb: null });
    expect(needIsComparable(gameNeed(fields("Modern GPU", null, "16 GB")))).toBe(false);
    expect(needIsComparable(gameNeed(fields("DX10", null, "4 GB")))).toBe(true);
    expect(needIsComparable(null)).toBe(false);
  });

  it("exige trazado de rayos sólo cuando el juego lo exige", () => {
    expect(gameNeed(fields("NVIDIA GeForce RTX 2060 SUPER 8 GB or AMD Radeon RX 6600 8 GB or Intel Arc A580", null, "16 GB", "GPU Hardware Ray Tracing Required"))!.rt).toBe(true);
    expect(gameNeed(fields("AMD Radeon RX 5700 / NVIDIA GeForce GTX 1070", null, "16 GB", "AMD Radeon RX 6700 XT or NVIDIA GeForce RTX 2070 required to support ray tracing."))!.rt).toBe(false);
    expect(gameNeed(fields("GeForce RTX 2060", null, "16 GB"))!.rt).toBe(false);
  });

  it("lo recomendado nunca pide menos que lo mínimo", () => {
    const { min, rec } = levelsOf({ min: fields("GTX 960 2GB", "Core i5-4460"), rec: fields("GTX 1060", "Quad Core") });
    expect(rec!.cpu).toBe(min!.cpu);
    expect(rec!.vramGb).toBe(2);
    expect(rec!.gpu!).toBeGreaterThan(min!.gpu!);
  });
});

describe("la ficha y la cola", () => {
  const data = { type: "game", name: "Resident Evil Requiem™", platforms: { windows: true }, pc_requirements: { minimum: REQUIEM }, release_date: { date: "26 Feb, 2026" }, capsule_image: "https://shared.akamai.steamstatic.com/x.jpg" };
  it("sólo publica juegos de Windows que no sean para adultos", () => {
    expect(parseSteamDetails(data)).toMatchObject({ name: "Resident Evil Requiem", year: 2026, rec: null });
    expect(parseSteamDetails({ ...data, type: "dlc" })).toBeNull();
    expect(parseSteamDetails({ ...data, platforms: { windows: false } })).toBeNull();
    expect(parseSteamDetails({ ...data, content_descriptors: { ids: [3] } })).toBeNull();
    expect(parseSteamDetails({ ...data, pc_requirements: [] })).toMatchObject({ min: null, rec: null });
  });

  it("el slug es el nombre, con el id si ya es de otro", () => {
    expect(gameSlug("Baldur's Gate 3")).toBe("baldurs-gate-3");
    expect(freeSlug("Prey", 480490, new Set(["prey"]))).toBe("prey-480490");
    expect(freeSlug("暖雪", 1296830, new Set())).toBe("steam-1296830");
  });

  it("primero lo nunca leído, después lo vencido", () => {
    const now = new Date("2026-12-28T00:00:00Z");
    const read = new Map([[1, "2026-12-01T00:00:00Z"], [2, "2026-01-01T00:00:00Z"]]);
    expect(dueSteamIds([1, 3, 2, 4], read, now, 10)).toEqual([3, 4, 2]);
    expect(dueSteamIds([1, 3, 2, 4], read, now, 1)).toEqual([3]);
  });
});

describe("los que no están en Steam", () => {
  const docs = (official as OfficialGame[]).map(officialDoc);
  it("todos se pueden comparar, con su página y sin repetirse", () => {
    for (const doc of docs) {
      expect(doc.comparable, doc.name).toBe(true);
      expect(doc.url).toMatch(/^https:\/\//);
    }
    expect(new Set(docs.map((doc) => doc.slug)).size).toBe(docs.length);
  });
  it("un juego que corre en gráficos integrados no pide una placa", () => {
    for (const slug of ["valorant", "fortnite", "minecraft-java-edition", "league-of-legends"]) expect(docs.find((doc) => doc.slug === slug)!.min!.gpu!, slug).toBeLessThan(12);
  });
});

describe("currency-pc-games", () => {
  it("está en pm2 y en el deploy", () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const app = require(path.join(ROOT, "ecosystem.config.js")).apps.find((entry: { name: string }) => entry.name === "currency-pc-games");
    expect(app).toMatchObject({ autorestart: false, script: "dist/sync_pc_games.js" });
    expect(fs.readFileSync(path.join(ROOT, "scripts/deploy-backend.sh"), "utf8")).toMatch(/OTHER_APPS=\([^)]*\bcurrency-pc-games\b[^)]*\)/);
  });
});
