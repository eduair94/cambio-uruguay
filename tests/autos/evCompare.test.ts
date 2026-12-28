import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EV_SALES_URL, EV_SOURCES, evChangeMessage, evFacts, nextSheet, parseEvSales, readEvCompare, type EvCompareMeta } from "../../classes/autos/evCompare";

// The shape of the four importers' pages and of the ranking, as read on 2026-12-27.
const AT = "2026-12-28T05:47:00.000Z";
const LATER = "2026-12-29T05:47:00.000Z";
const THIRD = "2026-12-30T05:47:00.000Z";

const car = (place: number, name: string, units: string | number, kind = "100% eléctrico") =>
  `<li><span>${place}</span><a href="/vehiculos/x"><b>${name}</b><small>${kind}</small></a><strong>${units}</strong> <i>unidades</i><p>Desde USD 20.790</p></li>`;
const NOVEMBER = [
  car(1, "Geely EX2", 387), car(2, "BYD New E2", 255), car(3, "BYD Yuan Plus", 220), car(4, "GWM ORA 5", 198), car(5, "GAC Aion V", 195),
  car(6, "BYD Seagull / Seagull Surf", 188), car(7, "Omoda E5", 170), car(8, "GAC Aion UT", 154),
  car(9, "Geely EX5 / EX5 EM-i", 153, "100% eléctrico e híbrido enchufable"), car(10, "Changan Nevo Q05 EV", 138),
];
const ranking = (month: string, rows: readonly string[]) =>
  `<h1>Los eléctricos más vendidos en Uruguay</h1><p><time>${month}</time><span>·</span><span>Ventas por modelo, ACAU</span><span>·</span><a href="/mercado">Ver evolución</a></p>
   <ol>${rows.join("")}</ol><h2>Meses anteriores</h2><h3>Octubre de 2026</h3><ul><li><b>BYD Yuan Pro EV</b> <i>379</i></li></ul>`;

const PAGES: Record<string, string> = {
  "byd-yuan-plus": `<title>BYD YUAN PLUS - BYD Auto Uruguay</title><h1>BYD YUAN PLUS</h1><a href="/r">Reservar</a><b>7.3 s</b><p>Aceleración de 0 a 100 km/h</p><b>480 km</b><p>440l de baúl. 6 airbags y ADAS en versión GS.</p>
    <a href="https://byd.com.uy/wp-content/uploads/2024/01/BYD_FICHA-TECNICA_YUAN-PLUS_oct26.pdf">Descargar ficha técnica</a><h2>También te puede interesar</h2><h3>BYD Ti7</h3><p>1015 km autonomía combinada</p><p>Desde USD 57.990</p>`,
  "gac-aion-v": `<a>PRECIOS</a><a>COLORES</a><p>AION V Plus y AION V Max, hasta 505 km y 602 km, motores de 135 kW (184 CV) y 150 kW (204 CV)</p><p>AION V Plus USD 28.990</p><p>AION V Max USD 31.990</p><p>GARANTÍA 8 AÑOS</p><a href="/fichas/dca9.pdf">Ficha Técnica</a><a>Solicitar Test Drive</a>`,
  "gwm-5": `<h2>El SUV 100% eléctrico para las familias de hoy</h2><p>520 km de autonomía (NEDC), 6 airbags, baúl de 422L y 1120L</p><h3>ORA 5 MIDDLE</h3><b>24.990</b><p>Capacidad de batería: 58.33 kWh</p><h3>ORA 5 HIGH</h3><b>27.490</b><h2>Elegí tu color</h2>`,
  "geely-ex5": `<h2>ESPECIFICACIONES</h2><b>495 km NEDC</b><p>en su versión Pro y Max y</p><b>410 km NEDC</b><p>de autonomía en su versión Urban.</p><a href="/2026/10/Ficha-Tecnica-GEELY-EX5.pdf">Descargar ficha técnica</a><b>6 Airbags</b><h2>Solicita una prueba de manejo</h2>`,
};
const source = (slug: string) => EV_SOURCES.find(item => item.slug === slug)!;

/** The five pages, with whatever a test replaces; null = the site does not answer. */
const site = (over: Record<string, string | null> = {}) => async (url: string) => {
  const own = url === EV_SALES_URL ? "sales" : EV_SOURCES.find(item => item.page === url)?.slug;
  const body = own ? (own in over ? over[own]! : own === "sales" ? ranking("Noviembre de 2026", NOVEMBER) : PAGES[own]!) : (over.robots ?? null);
  return { body, failure: body === null ? "HTTP 503" : null };
};
const read = (previous: EvCompareMeta | null, at: string, over?: Record<string, string | null>) => readEvCompare(previous, site(over), at);

describe("las unidades vendidas", () => {
  it("lee el último mes, no los anteriores, y dice cuál suma un híbrido", () => {
    expect(parseEvSales(ranking("Noviembre de 2026", NOVEMBER), AT)).toEqual({
      month: "2026-11", readAt: AT, floor: 138, mixed: ["geely-ex5"],
      units: { "byd-yuan-plus": 220, "gac-aion-v": 195, "gwm-5": 198, "geely-ex5": 153 },
    });
    expect(parseEvSales(ranking("Setiembre de 2026", NOVEMBER), AT).month).toBe("2026-09");
  });

  it("el que no está entre los diez queda sin número, no en cero; dos filas del mismo auto no se eligen", () => {
    const without = NOVEMBER.map(row => row.replace("BYD Yuan Plus", "BYD Yuan Pro EV").replace("GAC Aion UT", "GAC Aion V Max"));
    const { units } = parseEvSales(ranking("Noviembre de 2026", without), AT);
    expect(units["byd-yuan-plus"]).toBeNull();
    expect(units).not.toHaveProperty("gac-aion-v");
  });

  it("no acepta otra página, un mes sin terminar ni un ranking desordenado o cortado", () => {
    expect(() => parseEvSales("<h1>Checking your browser</h1>", AT)).toThrow("month");
    expect(() => parseEvSales(ranking("Diciembre de 2026", NOVEMBER), AT)).toThrow("not ended");
    expect(() => parseEvSales(ranking("Noviembre de 2026", NOVEMBER.slice(0, 5)), AT)).toThrow("5 readable rows");
    expect(() => parseEvSales(ranking("Noviembre de 2026", [car(1, "Geely EX2", 87), ...NOVEMBER.slice(1)]), AT)).toThrow("readable rows");
  });
});

describe("las páginas de los importadores", () => {
  it("guarda versiones, cifras y ficha; ni precios ni otros modelos", () => {
    const byd = evFacts(source("byd-yuan-plus"), PAGES["byd-yuan-plus"]!);
    expect(byd).toEqual(expect.arrayContaining(["480 km", "440l", "6 airbags", "byd yuan plus", "BYD_FICHA-TECNICA_YUAN-PLUS_oct26.pdf"]));
    expect(byd.join()).not.toMatch(/1015|57\.990/);
    expect(evFacts(source("gac-aion-v"), PAGES["gac-aion-v"]!)).toEqual(expect.arrayContaining(["aion v plus", "aion v max", "184 cv", "8 años", "dca9.pdf"]));
    expect(evFacts(source("gwm-5"), PAGES["gwm-5"]!)).toEqual(expect.arrayContaining(["ora 5 middle", "ora 5 high", "58.33 kwh"]));
    expect(evFacts(source("geely-ex5"), PAGES["geely-ex5"]!)).toEqual(expect.arrayContaining(["pro y max", "urban", "410 km"]));
    for (const { slug, page } of EV_SOURCES)
      expect(evFacts(source(slug), PAGES[slug]!), page).toEqual(evFacts(source(slug), PAGES[slug]!.replace(/USD [\d.]+/g, "USD 19.990").replace(/2[47]\.\d90/g, "19.990")));
  });

  it("un cambio necesita dos lecturas iguales; una sola no mueve nada, ni la fecha", () => {
    const first = nextSheet(undefined, ["480 km"], AT);
    const once = nextSheet(first, ["520 km"], LATER);
    expect(once).toEqual({ facts: ["480 km"], readAt: AT, changedAt: null, pending: ["520 km"] });
    expect(nextSheet(once, ["480 km"], THIRD)).toEqual({ facts: ["480 km"], readAt: THIRD, changedAt: null, pending: null });
    expect(nextSheet(once, ["520 km"], THIRD)).toEqual({ facts: ["520 km"], readAt: THIRD, changedAt: THIRD, pending: null });
  });
});

describe("la lectura de cada día", () => {
  it("avisa una vez del Yuan Plus renovado, con lo que cambió", async () => {
    const { meta: first, changes } = await read(null, AT);
    expect(changes).toEqual([]);
    expect(first.sheetsReadAt).toBe(AT);
    const renewed = { "byd-yuan-plus": PAGES["byd-yuan-plus"]!.replace("480 km", "570 km").replace("oct26", "mar27") };
    const second = await read(first, LATER, renewed);
    expect(second.changes).toEqual([]);
    const third = await read(second.meta, THIRD, renewed);
    expect(third.changes).toEqual([
      expect.objectContaining({ slug: "byd-yuan-plus", added: ["570 km", "BYD_FICHA-TECNICA_YUAN-PLUS_mar27.pdf"], removed: ["480 km", "BYD_FICHA-TECNICA_YUAN-PLUS_oct26.pdf"] }),
    ]);
    expect(evChangeMessage(third.changes)).toContain("570 km");
    expect(evChangeMessage(third.changes)).not.toMatch(/[_*`[\]]/);
    expect((await read(third.meta, "2026-12-31T05:47:00.000Z", renewed)).changes).toEqual([]);
  });

  it("lo que falla conserva su lectura y su fecha, sin frenar a los demás", async () => {
    const { meta: first } = await read(null, AT);
    const { meta, failures, read: pages } = await read(first, LATER, { sales: null, "gwm-5": "<h1>Mantenimiento</h1>" });
    expect(pages).toBe(3);
    expect(failures).toHaveLength(2);
    expect(meta.sales).toEqual(first.sales);
    expect(meta.sheets["gwm-5"]).toEqual(first.sheets["gwm-5"]);
    expect(meta.sheets["geely-ex5"]!.readAt).toBe(LATER);
    expect(meta.sheetsReadAt).toBe(AT);
    expect((await read(null, AT, { "gwm-5": null })).meta.sheetsReadAt).toBeNull();
  });

  it("no vuelve a un mes anterior y respeta robots.txt", async () => {
    const { meta: first } = await read(null, AT);
    const older = await read(first, LATER, { sales: ranking("Octubre de 2026", NOVEMBER) });
    expect(older.meta.sales).toEqual(first.sales);
    expect(older.failures[0]).toContain("2026-10");
    expect((await read(null, AT, { robots: "User-agent: *\nDisallow: /" })).read).toBe(0);
  });
});

it("compara los mismos autos que la página y está registrado", () => {
  const catalogue = readFileSync("app/utils/electricCarCompare.ts", "utf8");
  expect(EV_SOURCES.map(item => item.slug)).toEqual([...catalogue.matchAll(/^ {4}slug: '([^']+)'/gm)].map(match => match[1]));
  for (const { page } of EV_SOURCES) expect(catalogue).toContain(page);
  expect(readFileSync("scripts/deploy-backend.sh", "utf8")).toContain("currency-autos-electricos");
  expect(readFileSync("ecosystem.config.js", "utf8")).toContain("dist/sync_autos_electricos.js");
});
