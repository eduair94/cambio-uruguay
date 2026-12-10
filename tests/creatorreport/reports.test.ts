import { describe, expect, it } from "vitest";
import { creatorPages, exclusivePages, parseCreatorCatalog } from "../../classes/creatorreport/catalog";
import { monthWindow } from "../../classes/creatorreport/month";
import { buildReportRequests, hasAnything, readCreatorStats } from "../../classes/creatorreport/reports";
import { ALL_DIMS, RAW_CATALOG, catalog, report } from "./fixtures";

const nov = monthWindow("2026-11")!;
const dec = monthWindow("2026-12")!;
const jan = monthWindow("2027-01")!;

describe("catálogo de /api/creator-videos", () => {
  it("una respuesta sin creadores o sin videos es una ruta rota, no un catálogo vacío", () => {
    expect(() => parseCreatorCatalog({})).toThrow();
    expect(() => parseCreatorCatalog({ creators: RAW_CATALOG.creators, videos: [] })).toThrow();
  });

  it("páginas del creador y las que son sólo suyas", () => {
    const c = catalog();
    expect(creatorPages(c, "javier")).toEqual(["/tarjetas-de-debito-uruguay", "/inversiones-uruguay"]);
    // /inversiones-uruguay también tiene un video de otra persona.
    expect(exclusivePages(c, "javier")).toEqual(["/tarjetas-de-debito-uruguay"]);
    expect(c.homeCreatorId).toBe("javier");
  });
});

describe("pedidos a GA4", () => {
  it("todo pedido filtra por el host del sitio y las vistas además por Uruguay", () => {
    const reqs = buildReportRequests({ catalog: catalog(), creatorId: "javier", window: jan, dimensions: ALL_DIMS });
    expect(reqs.map((r) => r.key)).toEqual(["pageViews", "plays", "clicksByKind"]);
    for (const r of reqs) expect(JSON.stringify(r.request.dimensionFilter)).toContain("cambio-uruguay.com");
    expect(JSON.stringify(reqs[0].request.dimensionFilter)).toContain('"value":"UY"');
    expect(JSON.stringify(reqs[1].request.dimensionFilter)).toContain("he3SyAROyxU");
    expect(JSON.stringify(reqs[2].request.dimensionFilter)).toContain('"value":"javier"');
  });

  it("antes del 10/12/2026 no pide las dimensiones nuevas: cuenta los clics por ruta", () => {
    const reqs = buildReportRequests({ catalog: catalog(), creatorId: "javier", window: nov, dimensions: ALL_DIMS });
    expect(reqs.map((r) => r.key)).toEqual(["pageViews", "clicksByPath"]);
  });

  it("un mes que cruza el 10/12 pide las dos formas de contar clics", () => {
    const reqs = buildReportRequests({ catalog: catalog(), creatorId: "javier", window: dec, dimensions: ALL_DIMS });
    expect(reqs.map((r) => r.key)).toEqual(["pageViews", "plays", "clicksByKind", "clicksByPath"]);
  });

  it("no nombra una dimensión que la propiedad no tiene (el lote fallaría entero)", () => {
    const reqs = buildReportRequests({ catalog: catalog(), creatorId: "javier", window: jan, dimensions: [] });
    expect(reqs.map((r) => r.key)).toEqual(["pageViews"]);
  });
});

describe("lectura de las respuestas", () => {
  it("suma vistas por página sin importar el idioma ni la barra final, y aparta la portada", () => {
    const plan = { catalog: catalog(), creatorId: "javier", window: jan };
    const reqs = buildReportRequests({ ...plan, dimensions: ALL_DIMS });
    const stats = readCreatorStats(plan, reqs, [
      report(["pagePath"], ["screenPageViews"], [
        ["/inversiones-uruguay", 100],
        ["/en/inversiones-uruguay/", 5],
        ["/tarjetas-de-debito-uruguay", 40],
        ["/", 900],
        ["/pt", 10],
      ]),
      report(["customEvent:video_id"], ["eventCount"], [
        ["3pr3cvroY6s", 7],
        ["he3SyAROyxU", 2],
        ["(not set)", 50],
      ]),
      report(["customEvent:link_kind"], ["eventCount"], [
        ["subscribe", 3],
        ["channel", 1],
      ]),
    ]);
    expect(stats.pages).toEqual([
      { path: "/inversiones-uruguay", viewsUy: 105, videoIds: ["3pr3cvroY6s", "he3SyAROyxU"] },
      { path: "/tarjetas-de-debito-uruguay", viewsUy: 40, videoIds: ["3pr3cvroY6s"] },
    ]);
    expect(stats.pageViewsUy).toBe(145);
    expect(stats.homeViewsUy).toBe(910);
    expect(stats.plays).toEqual({
      measured: true,
      partialSince: null,
      total: 9,
      byVideo: [
        { videoId: "3pr3cvroY6s", title: "¿Débito o Crédito?", plays: 7 },
        { videoId: "he3SyAROyxU", title: "¿Prex o Gletir?", plays: 2 },
      ],
    });
    expect(stats.clicks).toEqual({
      total: 4,
      byKind: [
        { kind: "subscribe", count: 3 },
        { kind: "channel", count: 1 },
      ],
      kindsSince: null,
    });
    expect(hasAnything(stats)).toBe(true);
  });

  it("antes del 10/12: reproducciones sin medir y clics sólo de páginas donde no hay otro creador", () => {
    const plan = { catalog: catalog(), creatorId: "javier", window: nov };
    const reqs = buildReportRequests({ ...plan, dimensions: ALL_DIMS });
    const stats = readCreatorStats(plan, reqs, [
      report(["pagePath"], ["screenPageViews"], [["/inversiones-uruguay", 10]]),
      report(["customEvent:content_path"], ["eventCount"], [
        ["/tarjetas-de-debito-uruguay", 2],
        ["/fr/tarjetas-de-debito-uruguay", 1],
        ["/inversiones-uruguay", 5],
        ["/", 4],
        ["/otra-pagina", 9],
      ]),
    ]);
    expect(stats.plays.measured).toBe(false);
    // 2 + 1 de su página exclusiva + 4 de la portada; los 5 de la página compartida no se atribuyen.
    expect(stats.clicks).toEqual({ total: 7, byKind: [], kindsSince: null });
  });

  it("un mes que cruza el 10/12 toma el mayor de los dos conteos y avisa desde cuándo hay detalle", () => {
    const plan = { catalog: catalog(), creatorId: "javier", window: dec };
    const reqs = buildReportRequests({ ...plan, dimensions: ALL_DIMS });
    const stats = readCreatorStats(plan, reqs, [
      report(["pagePath"], ["screenPageViews"], []),
      report(["customEvent:video_id"], ["eventCount"], [["3pr3cvroY6s", 1]]),
      report(["customEvent:link_kind"], ["eventCount"], [["video", 2]]),
      report(["customEvent:content_path"], ["eventCount"], [["/tarjetas-de-debito-uruguay", 6]]),
    ]);
    expect(stats.clicks.total).toBe(6);
    expect(stats.clicks.kindsSince).toBe("2026-12-10");
    expect(stats.plays.partialSince).toBe("2026-12-10");
  });

  it("un mes sin nada no tiene nada que contar", () => {
    const plan = { catalog: catalog(), creatorId: "otra", window: jan };
    const reqs = buildReportRequests({ ...plan, dimensions: ALL_DIMS });
    const stats = readCreatorStats(plan, reqs, reqs.map(() => ({})));
    expect(stats.homeViewsUy).toBeNull();
    expect(hasAnything(stats)).toBe(false);
  });
});
