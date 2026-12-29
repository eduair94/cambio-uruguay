// Static tripwire: every directory that publishes Facebook rows applies the one availability
// verdict (classes/fbphotos/unavailable.ts), and every reader that already sees an item's state
// records it. A tenth publisher, or a refactor that drops the filter from one of these nine, fails
// here instead of showing a sold advert for weeks.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string): string => readFileSync(join(__dirname, "..", "..", file), "utf8");

const PUBLISHERS = ["sync_equipar.ts", "sync_movilidad.ts", "sync_cortacesped.ts", "sync_contenedores.ts", "sync_autos.ts", "sync_motos.ts", "sync_computadoras.ts", "sync_repuestos.ts", "sync_rentals.ts"];
const READERS = ["classes/autos/facebookRun.ts", "sync_computadoras.ts"];

describe("los nueve directorios con filas de Facebook", () => {
  for (const file of PUBLISHERS) {
    it(`${file} carga el veredicto una vez y saca los no disponibles`, () => {
      const source = read(file);
      expect(source).toMatch(/from "\.\/classes\/fbphotos\/unavailable"/);
      expect(source.match(/loadFacebookUnavailable\(\)/g) ?? []).toHaveLength(1);
      expect(source).toContain("dropUnavailableFacebook(");
      expect(source).toContain("facebook no disponibles fuera");
    });
  }

  it("equipar, movilidad y cortacésped filtran antes de armar el catálogo", () => {
    for (const file of ["sync_equipar.ts", "sync_movilidad.ts", "sync_cortacesped.ts"]) {
      const source = read(file);
      expect(source.indexOf("dropUnavailableFacebook(")).toBeGreaterThan(0);
      expect(source.indexOf("dropUnavailableFacebook(")).toBeLessThan(source.indexOf("buildEquiparCatalog({"));
    }
  });

  // The rows of these three outlive a harvest: saving unmarks what was kept (equiparListingUpsert),
  // and the dropped rows get their verdict back, so a lost or out-of-order mark heals every run.
  it("equipar, movilidad y cortacésped vuelven a marcar lo que sacaron, después de guardar", () => {
    const cases: Array<[string, string, string]> = [
      ["sync_equipar.ts", "equiparlistings", "saveEquiparListings(rows, today)"],
      ["sync_movilidad.ts", "movilidadlistings", "saveMovilidadListings(rows, today)"],
      ["sync_cortacesped.ts", "cortacespedlistings", "saveCortacespedListings(rows, today)"],
      ["sync_contenedores.ts", "contenedorlistings", "saveContenedorListings(rows, today)"],
      ["sync_tecnologia.ts", "tecnologialistings", "saveTecnologiaListings(rows, today)"],
    ];
    for (const [file, collection, save] of cases) {
      const source = read(file);
      const call = source.indexOf(`markDroppedFacebookRows("${collection}", available.droppedIds, unavailable)`);
      expect(call, file).toBeGreaterThan(source.indexOf(save));
      expect(source.match(/markDroppedFacebookRows\(/g) ?? [], file).toHaveLength(1);
    }
    // Dry runs return before the save, so they never reach the re-mark (the local .env is production).
    for (const file of ["sync_movilidad.ts", "sync_cortacesped.ts", "sync_contenedores.ts", "sync_tecnologia.ts"]) {
      const source = read(file);
      expect(source.indexOf("markDroppedFacebookRows(")).toBeGreaterThan(source.search(/if \(dryRun\)/));
    }
    expect(read("classes/equipar/store.ts")).toContain('$unset: { unavailable: "" }');
  });

  it("repuestos vuelve a marcar lo que sacó, y nunca en un --dry-run", () => {
    const source = read("sync_repuestos.ts");
    expect(source).toContain('if (!dryRun) await markDroppedFacebookRows("carpartlistings", available.droppedIds, unavailable)');
    expect(read("classes/repuestos/store.ts")).toContain('$unset: { unavailable: "" as const }');
  });

  it("alquileres filtra la cosecha y saca de lo guardado lo que Facebook ya no ofrece, con la baja anotada antes", () => {
    const source = read("sync_rentals.ts");
    expect(source.indexOf("dropUnavailableFacebook(")).toBeLessThan(source.indexOf("buildRentalProperties(harvest.listings"));
    expect(source.indexOf("await recordFacebookRentalDepartures(")).toBeGreaterThan(source.indexOf("await dropReassignedOffers("));
    expect(source.indexOf("await recordFacebookRentalDepartures(")).toBeLessThan(source.indexOf("await dropStoredRentalOffers("));
  });

  it("autos y motos filtran antes de deduplicar, así el veredicto vale para todo lo que sigue", () => {
    const autos = read("sync_autos.ts");
    expect(autos.indexOf("dropUnavailableFacebook(")).toBeLessThan(autos.indexOf("dedupeAcrossSources(enrichedAll)"));
    const motos = read("sync_motos.ts");
    expect(motos.indexOf("dropUnavailableFacebook(")).toBeLessThan(motos.indexOf("dedupeMotos("));
  });
});

describe("los lectores que ya ven el estado lo anotan", () => {
  for (const file of READERS) {
    it(`${file} llama a recordFacebookAvailability`, () => {
      expect(read(file)).toContain("recordFacebookAvailability(");
    });
  }

  // Motos replays the cards currency-autos stored (`carfbcards`), which autos already recorded when it
  // read them: recording them again every hour would replay stale observations.
  it("motos no vuelve a anotar las tarjetas que guardó autos", () => {
    expect(read("sync_motos.ts")).not.toContain("recordFacebookAvailability(");
  });

  it("las fichas se anotan con el mapeo completo de la página", () => {
    expect(read("classes/autos/facebookRun.ts")).toContain("facebookItemState(");
    expect(read("sync_computadoras.ts")).toContain("facebookItemState(");
  });

  // The local .env points at production: a dry run reads, it never writes a verdict.
  it("ningún lector anota en un --dry-run", () => {
    const computadoras = read("sync_computadoras.ts");
    expect(computadoras).toContain("readFacebookDetails(targets, fast, db && !dryRun)");
    expect(computadoras).toContain("if (record && state) await recordFacebookAvailability(");
    const autos = read("classes/autos/facebookRun.ts");
    const autosGate = autos.indexOf("if (!options.dryRun) {");
    expect(autosGate).toBeGreaterThan(0);
    expect(autos.indexOf("recordFacebookAvailability(")).toBeGreaterThan(autosGate);
    expect(autos.indexOf("recordFacebookAvailability(")).toBeLessThan(autos.indexOf("const cards = options.dryRun"));
  });

  it("las tarjetas sólo prueban lo que dicen explícitamente", () => {
    expect(read("classes/autos/facebookRun.ts")).toContain("availabilityFromCard(");
  });
});
