import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { buildRegistryResponse } from "../../classes/bcuregistry/api";
import { acceptBranchGeocode, branchGeocodeQuery, geocodeBranch } from "../../classes/bcuregistry/geocode";
import data from "../../classes/bcuregistry/research.json";
import { closedResearchOrigins, loadResearch, researchErrors, type RegistryResearch } from "../../classes/bcuregistry/research";
import { origins } from "../../classes/origins";
import type { StoredInstitutionDoc } from "../../classes/bcuregistry/store";

const ROOT = path.join(__dirname, "../..");

const geoResult = (over: Record<string, unknown> = {}) => ({
  formatted_address: "Treinta y Tres Orientales 1146, 40000 Rivera, Departamento de Rivera, Uruguay",
  geometry: { location: { lat: -30.896, lng: -55.536 }, location_type: "ROOFTOP" },
  address_components: [{ long_name: "Departamento de Rivera", types: ["administrative_area_level_1", "political"] }],
  ...over,
});

describe("geocodificación de sucursales", () => {
  const q = branchGeocodeQuery("Treinta Y Tres Orientales 1146", "RIVERA", "RIVERA");

  it("arma la consulta sin repetir la localidad que es el departamento", () => {
    expect(branchGeocodeQuery("Sarandi 556 - ", "MONTEVIDEO", "MONTEVIDEO")).toBe("Sarandi 556, MONTEVIDEO, Uruguay");
    expect(branchGeocodeQuery("Puig 683", "TRINIDAD", "FLORES")).toBe("Puig 683, TRINIDAD, FLORES, Uruguay");
  });

  it("acepta una dirección exacta del mismo departamento", () => {
    expect(acceptBranchGeocode(q, "RIVERA", geoResult())).toMatchObject({ latitude: -30.896, longitude: -55.536 });
  });

  it("rechaza el resultado que cae en otro departamento", () => {
    const montevideo = geoResult({ address_components: [{ long_name: "Departamento de Montevideo", types: ["administrative_area_level_1"] }] });
    expect(acceptBranchGeocode(q, "RIVERA", montevideo)).toBeNull();
  });

  it("rechaza el centroide de una calle (sin número)", () => {
    const centroid = geoResult({ geometry: { location: { lat: -30.9, lng: -55.5 }, location_type: "GEOMETRIC_CENTER" } });
    expect(acceptBranchGeocode(q, "RIVERA", centroid)).toBeNull();
  });

  it("sin dirección no pregunta", async () => {
    let asked = 0;
    const r = await geocodeBranch("", "X", "Y", async () => {
      asked++;
      return null;
    });
    expect(r.point).toBeNull();
    expect(asked).toBe(0);
  });
});

describe("research.json", () => {
  it("cada entrada es válida (la tarea programada la edita por PR)", () => {
    const errors = Object.entries((data as { entries: Record<string, unknown> }).entries).flatMap(([k, v]) => researchErrors(k, v));
    expect(errors).toEqual([]);
  });

  it("rechaza lo que no puede llegar a la página", () => {
    expect(researchErrors("2360", { ratesSource: "web", status: "operating", checkedAt: "2026-12-11" })).toContain("2360: falta ratesUrl");
    expect(researchErrors("2360", { ratesSource: "none", status: "operating", checkedAt: "11/12/2026" })).toHaveLength(1);
    expect(researchErrors("2360", { ratesSource: "none", status: "operating", checkedAt: "2026-12-11", website: "http://x.com" })).toHaveLength(1);
    expect(researchErrors("abc", { ratesSource: "none", status: "operating", checkedAt: "2026-12-11" })).toHaveLength(1);
    expect(researchErrors("2360", { ratesSource: "none", status: "operating", checkedAt: "2026-12-11" })).toEqual([]);
  });

  it("un pin a mano tiene que caer en Uruguay, con fuente y fecha", () => {
    const base = { ratesSource: "none", status: "operating", checkedAt: "2026-12-19" };
    const pin = { lat: -30.4, lng: -56.46, source: "https://www.google.com/maps/place/X", checkedAt: "2026-12-19" };
    expect(researchErrors("2550", { ...base, pins: { "1": pin } })).toEqual([]);
    expect(researchErrors("2550", { ...base, pins: { "1": { ...pin, lat: -56.46, lng: -30.4 } } })).toHaveLength(1);
    expect(researchErrors("2550", { ...base, pins: { "1": { ...pin, source: "" } } })).toHaveLength(1);
    expect(researchErrors("2550", { ...base, pins: { uno: pin } })).toHaveLength(1);
  });

  it("sólo saca del mapa negocios cerrados sin pizarra activa", () => {
    const base = { ratesSource: "none", checkedAt: "2026-12-11" } as const;
    const research: Record<string, RegistryResearch> = {
      "1": { ...base, status: "closed", origin: "cerrada" },
      "2": { ...base, status: "closed", origin: "con_pizarra" },
      "3": { ...base, status: "closed" },
      "4": { ...base, status: "unknown", origin: "dudosa" },
    };
    expect(closedResearchOrigins(research, new Set(["con_pizarra"]))).toEqual([{ nroinst: "1", origin: "cerrada" }]);
  });

  it("Pampex (cerrada, sin scraper) es la única que hoy sale del mapa por research.json", () => {
    expect(closedResearchOrigins(loadResearch(), new Set(Object.keys(origins)))).toEqual([{ nroinst: "2948", origin: "cambio_pampex" }]);
  });
});

const doc = (nroinst: string, over: Partial<StoredInstitutionDoc> = {}): StoredInstitutionDoc => ({
  nroinst,
  category: "casa",
  razonSocial: `R ${nroinst} S.A.`,
  nombreFantasia: "",
  address: "",
  phone: "",
  website: "www.x.com.uy",
  email: "",
  estado: "Activa",
  status: "active",
  firstSeenAt: "2026-12-11",
  lastSeenAt: "2026-12-11",
  removedAt: null,
  branchesCheckedAt: null,
  branches: [],
  origin: null,
  ...over,
});

describe("buildRegistryResponse", () => {
  it("cuenta seguidas, con cotización y sin seguir, y prefiere la marca de la investigación", () => {
    const r = buildRegistryResponse(
      [doc("1", { origin: "gales" }), doc("2", { origin: "aspen" }), doc("3"), doc("4", { status: "removed" })],
      [],
      null,
      { "3": { brand: "Cambio Tres", ratesSource: "none", status: "operating", checkedAt: "2026-12-11" } },
      new Set(["gales"])
    );
    expect(r.counts).toMatchObject({ active: 3, tracked: 2, withRates: 1, untracked: 1, removed: 1 });
    expect(r.institutions.find((i) => i.nroinst === "3")).toMatchObject({ name: "Cambio Tres", hasRates: false, website: "https://www.x.com.uy/" });
    expect(r.institutions.find((i) => i.nroinst === "1")?.hasRates).toBe(true);
  });

  it("el pin de research.json le gana al punto del registro, salvo que sea anterior a la mudanza", () => {
    const branch = (n: string, geo: { lat: number; lng: number } | null, movedAt?: string) =>
      ({ n, name: "", address: "", locality: "", department: "", phone: "", hours: "", notes: "", status: "active", firstSeenAt: "", lastSeenAt: "", closedSeenAt: null, geo: geo && { ...geo, source: "bcu_suc", query: "", formatted: "", at: "" }, movedAt }) as any;
    const pin = (lat: number, lng: number) => ({ lat, lng, source: "https://www.google.com/maps/place/X", checkedAt: "2026-12-19" });
    const r = buildRegistryResponse(
      [doc("5", { branches: [branch("1", null), branch("2", { lat: -34.9, lng: -56.1 }), branch("3", null), branch("4", { lat: -34.7, lng: -56.2 }, "2026-12-20T11:19:00.000Z")] })],
      [],
      null,
      { "5": { ratesSource: "none", status: "operating", checkedAt: "2026-12-19", pins: { "1": pin(-34.8, -56.0), "2": pin(-33, -55), "4": pin(-32, -57) } } },
      new Set()
    );
    const [b1, b2, b3, b4] = r.institutions[0].branches;
    expect([b1.lat, b1.lng]).toEqual([-34.8, -56.0]);
    expect([b2.lat, b2.lng]).toEqual([-33, -55]);
    expect([b3.lat, b3.lng]).toEqual([null, null]);
    expect([b4.lat, b4.lng]).toEqual([-34.7, -56.2]);
  });
});

describe("currency-bcu-registry", () => {
  it("está en pm2 y arranca en el VPS", () => {
    const apps = require(path.join(ROOT, "ecosystem.config.js")).apps as Array<{ name: string; script: string; cron_restart?: string }>;
    expect(apps.find((a) => a.name === "currency-bcu-registry")).toMatchObject({ script: "dist/sync_bcu_registry.js", cron_restart: "19 11 * * *" });
    const deploy = readFileSync(path.join(ROOT, "scripts/deploy-backend.sh"), "utf8");
    expect(deploy).toMatch(/OTHER_APPS=\([^)]*\bcurrency-bcu-registry\b/);
  });
});
