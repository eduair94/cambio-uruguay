import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { refreshBranchSites } from "../../classes/autos/contacts/branchContacts";
import { matchBranch, matchDealerAds, readBranches, type DealerAdvert } from "../../classes/autos/contacts/dealerWeb";
import { carContactHash } from "../../classes/autos/contacts/optout";

const allowed = new Set<string>();
const ad: DealerAdvert = {
  key: "ml-MLU1000000", name: "Silca", department: "Montevideo", neighborhood: "Tres Cruces",
  sellerId: "1234", description: "Silca, Gral. Pagola 2333",
};
const sales = "<h2>Silca Tres Cruces</h2><p>Gral. Pagola 2333 esq. Bv. Artigas</p>Tel. 2111 1111 <strong>Ventas</strong>";
const silca = readBranches("silca", sales + " Taller 2123 4567 Silca Las Piedras Camino Pattarino esq. Ruta 48 Tel. 2222 2222 Ventas");
const office = (overrides: Partial<DealerAdvert>) => matchBranch({ ...ad, ...overrides }, silca, allowed);

describe("Líneas comerciales por aviso", () => {
  it("la API y el job usan la misma lista de sucursales, direcciones y evidencias", () => {
    const source = (file: string) => readFileSync(resolve(__dirname, "../..", file), "utf8")
      .split("export const CAR_BRANCH_RULES = ")[1]?.replace(/[\r\n ]/g, "");
    const backend = source("classes/autos/contacts/branchRules.ts");
    expect(backend).toContain("silca-piedras");
    expect(backend).toBe(source("app/utils/carBranchRules.ts"));
  });

  it("reutiliza la lectura, no renueva una caída y retira una línea eliminada", async () => {
    const at = new Date("2026-11-05T10:00:00Z");
    const later = (days: number) => new Date(at.getTime() + days * 86_400_000);
    const read = vi.fn(async () => silca);
    const { snapshots } = await refreshBranchSites([], ["silca"], at, read);
    expect(snapshots[0].branches).toEqual(silca);
    expect((await refreshBranchSites(snapshots, ["silca"], later(0.5), read)).changed).toBe(false);
    expect(read).toHaveBeenCalledTimes(1);
    const outage = () => Promise.resolve(null);
    expect((await refreshBranchSites(snapshots, ["silca"], later(2), outage)).snapshots).toEqual(snapshots);
    expect((await refreshBranchSites(snapshots, ["silca"], later(22), outage)).snapshots).toEqual([]);
    const removed = await refreshBranchSites(snapshots, ["silca"], later(2), async () => []);
    expect(removed.changed).toBe(true);
    expect(removed.snapshots[0].branches).toEqual([]);
  });

  it("exige la marca, la dirección y la zona del local de ventas", () => {
    expect(office({})?.phones.map(p => p.value)).toEqual(["+59821111111"]);
    expect(office({ department: "Canelones", neighborhood: "Las Piedras", description: "SILCA, Ruta 48" })?.office).toBe("Las Piedras");
    expect(office({ description: "Silca" })).toBeNull();
    expect(office({ description: "Pagola 2333" })).toBeNull();
    expect(office({ neighborhood: "Sayago" })).toBeNull();
    expect(office({ name: "Suartil" })).toBeNull();
    expect(office({ sellerId: "" })).toBeNull();
    expect(office({ description: "Silca Pagola 2333 y Ruta 48" })).toBeNull();
    expect(office({ description: "Suartil en Silca Pagola 2333" })).toBeNull();
  });

  it("descarta líneas ocultas, de taller, repetidas o dadas de baja", () => {
    for (const html of ["<div style='display: none'>" + sales + "</div>", "<template>" + sales + "</template>",
      "<p hidden>Silca Tres Cruces</p>", sales.replace("Ventas", "Taller"), sales + sales]) {
      expect(readBranches("silca", html)).toHaveLength(0);
    }
    expect(matchBranch(ad, silca, new Set([carContactHash("+59821111111")]))).toBeNull();
  });

  it("cuenta diez avisos distintos de la sucursal y nunca extiende su línea al resto", () => {
    const ads = Array.from({ length: 9 }, (_, i) => ({ ...ad, key: String(i) }));
    const extra = [
      ad, { ...ad, key: "otra-cuenta", sellerId: "345" }, { ...ad, key: "sin-direccion", description: "Silca" },
      { ...ad, key: "otro-local", department: "Canelones", neighborhood: "Las Piedras", description: "Silca Ruta 48" },
    ];
    expect(matchDealerAds([...ads, ads[0], ...extra.slice(1)], silca, allowed).size).toBe(0);
    const found = matchDealerAds([...ads, ...extra], silca, allowed);
    expect(found.size).toBe(10);
    expect(found.has("sin-direccion")).toBe(false);
    expect(found.has("otro-local")).toBe(false);
  });

  it("separa Ciudad de la Costa de Punta del Este y aplica la baja a cada línea", () => {
    const fidocar = readBranches("fidocar", "Usados Fidocar Ruta Interbalnearia 22500 Ciudad de la Costa, Canelones Uruguay " +
      "091 111 111 - 092 222 222 Usados Fidocar Punta del Este 093 333 333");
    const aviso = { ...ad, name: "Usados Fidocar", department: "Canelones", neighborhood: "General Líber Seregni",
      description: "FIDOCAR - Interbalnearia km 22.500" };
    const office = matchBranch(aviso, fidocar, new Set([carContactHash("+59891111111")]));
    expect(office?.phones.map(p => p.value)).toEqual(["+59892222222"]);
    expect(matchBranch({ ...aviso, description: "Fidocar Interbalnearia km 22.5000" }, fidocar, allowed)).toBeNull();
  });

  it("exige el enlace exacto del catálogo, el mismo vendedor y la misma línea visible", () => {
    const arispe = { ...ad, name: "G Arispe Automotores", neighborhood: "Prado", description: "" };
    const link = '<a href="https://vehiculos.mercadolibre.com.uy/_CustId_1234">Stock</a>';
    const page = 'G. Arispe Automotores Contacto Directo +59891111111 <a href="https://wa.me/59891111111">Consultar</a>' + link;
    const result = (html: string) => matchDealerAds([arispe], readBranches("arispe", html), allowed);
    expect(result(page + link).size).toBe(1);
    expect(result(page.replace("1234", "5678")).size).toBe(0);
    expect(result(page + link.replace("1234", "5678")).size).toBe(0);
    expect(result(page.replace(".uy/", ".uy.example/")).size).toBe(0);
    expect(result(page.replace("wa.me/59891111111", "wa.me/59892222222")).size).toBe(0);
  });
});
