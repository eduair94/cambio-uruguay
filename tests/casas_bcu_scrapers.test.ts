// Las siete casas que se sumaron el 11/12/2026 desde el registro del BCU (empresas de servicios
// financieros que publican su pizarra en HTML). Los fixtures son recortes de las páginas reales de
// ese día, con los mismos bytes: cada test fija el markup que el lector espera y lo que NO tiene
// que publicar (paridades contra el dólar, filas de transferencia bancaria, una fecha vencida).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const get = vi.fn();
vi.mock("axios", () => ({
  default: { defaults: {}, get: (...a: unknown[]) => get(...a) },
}));

import CambioIberia from "../classes/cambios/cambio_iberia";
import Delta from "../classes/cambios/delta";
import Monex, { monexValidity } from "../classes/cambios/monex";
import Nixus from "../classes/cambios/nixus";
import Brimar, { brimarPair } from "../classes/cambios/brimar";
import Bacacay from "../classes/cambios/bacacay";
import Val from "../classes/cambios/val";
import { boardRows, decodeHtml, fetchBoardHtml, normLabel } from "../classes/cambios/board";
import { origins } from "../classes/origins";

const fixture = (name: string) => readFileSync(join(__dirname, "fixtures", "casas_bcu", `${name}.html`));

function serve(name: string, mutate?: (html: string) => string) {
  let bytes = fixture(name);
  if (mutate) bytes = Buffer.from(mutate(bytes.toString("utf8")), "utf8");
  get.mockResolvedValue({ data: bytes, headers: { "content-type": "text/html; charset=iso-8859-1" } });
}

const pick = (rows: { code: string; buy: number; sell: number }[]) =>
  Object.fromEntries(rows.map((r) => [r.code, [r.buy, r.sell]]));

beforeEach(() => {
  get.mockReset();
  vi.useRealTimers();
});

describe("pizarras de las casas sumadas desde el registro del BCU", () => {
  it("Iberia: lista ul.cotizaciones", async () => {
    serve("cambio_iberia");
    const rows = await new CambioIberia("cambio_iberia").get_data();
    expect(pick(rows)).toEqual({ USD: [40.15, 42.55], EUR: [43.3, 47.3], BRL: [7.05, 8.3], ARS: [0.02, 0.035] });
  });

  it("Delta: sólo las cuatro monedas de mostrador, nunca la fila de transferencia bancaria", async () => {
    serve("delta");
    const rows = await new Delta("delta").get_data();
    expect(pick(rows)).toEqual({ USD: [40.3, 42.7], ARS: [0.02, 0.04], BRL: [6.9, 8.15], EUR: [43.4, 47.4] });
  });

  it("Monex: lee la tabla y la fecha de vigencia", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-12T15:00:00Z") });
    serve("monex");
    const rows = await new Monex("monex").get_data();
    expect(pick(rows)).toEqual({ USD: [40.2, 42.6], ARS: [0.02, 0.035], BRL: [6.5, 8.3], EUR: [43.5, 47.1] });
    expect(monexValidity("Fecha de vigencia: 11/12/2026")?.toISOString().slice(0, 10)).toBe("2026-12-11");
  });

  it("Monex: una vigencia de hace más de una semana no se publica", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-30T15:00:00Z") });
    serve("monex");
    await expect(new Monex("monex").get_data()).rejects.toThrow(/Fecha de vigencia/);
  });

  it("Nixus: la tabla repetida cuenta una vez, la moneda sale de la clase del ícono", async () => {
    serve("nixus");
    const rows = await new Nixus("nixus").get_data();
    expect(rows).toHaveLength(4);
    expect(pick(rows)).toEqual({ USD: [40.3, 42.8], ARS: [0.019, 0.034], BRL: [7.05, 8.3], EUR: [43.4, 47.4] });
  });

  it("Brimar: artículo con «/» y «|» como separador", async () => {
    serve("brimar");
    const rows = await new Brimar("brimar").get_data();
    expect(pick(rows)).toEqual({ USD: [40.25, 42.55], ARS: [0.022, 0.032], BRL: [6.9, 8.15], EUR: [43.6, 47.6] });
    expect(brimarPair("40.25/ 42.55")).toEqual(["40.25", "42.55"]);
    expect(brimarPair("sin precio")).toBeNull();
  });

  it("Bacacay: sólo la tabla contra pesos uruguayos, nunca las paridades contra el dólar", async () => {
    serve("bacacay");
    const rows = await new Bacacay("bacacay").get_data();
    expect(pick(rows)).toEqual({ USD: [40.3, 42.8], EUR: [43, 47], ARS: [0.02, 0.035], BRL: [6.9, 8.3] });
  });

  it("VAL: fragmento AJAX con coma decimal; las filas de paridad quedan afuera", async () => {
    serve("val");
    const rows = await new Val("val").get_data();
    expect(pick(rows)).toEqual({ USD: [40.3, 42.8], ARS: [0.02, 0.035], BRL: [6.85, 8.1], EUR: [43.2, 47.9] });
    expect(get.mock.calls[0][0]).toContain("acotizaciondeldia.aspx");
  });

  it("una página sin pizarra es un error, no una casa que hoy no cotiza", async () => {
    serve("nixus", () => "<html><body>Mantenimiento</body></html>");
    await expect(new Nixus("nixus").get_data()).rejects.toThrow(/ninguna fila/);
  });

  it("las siete están registradas y cada una apunta a su ficha del BCU", () => {
    const expected: Record<string, string> = {
      cambio_iberia: "2470",
      delta: "2564",
      monex: "2450",
      nixus: "2587",
      brimar: "2460",
      bacacay: "2575",
      val: "2556",
    };
    for (const [key, nroinst] of Object.entries(expected)) {
      const Klass = (origins as Record<string, new (k: string) => { bcu: string }>)[key];
      expect(Klass, key).toBeDefined();
      expect(new Klass(key).bcu).toContain(`nroinst=${nroinst}`);
    }
  });
});

describe("board.ts", () => {
  it("normLabel saca tildes, espacios duros y mayúsculas", () => {
    expect(normLabel("  Dólar  americano ")).toBe("DOLAR AMERICANO");
  });

  it("decodeHtml lee UTF-8 aunque la cabecera diga otra cosa, y Latin-1 si no es UTF-8", () => {
    expect(decodeHtml(Buffer.from("Dólar", "utf8"))).toBe("Dólar");
    expect(decodeHtml(Buffer.from("Dólar", "latin1"))).toBe("Dólar");
  });

  it("fetchBoardHtml pide la página sin caché: la de Bacacay servía una copia vieja a axios", async () => {
    get.mockResolvedValue({ data: Buffer.from("<p>ok</p>") });
    await fetchBoardHtml("https://ejemplo.uy/");
    const [, config] = get.mock.calls[0] as [string, { headers: Record<string, string> }];
    expect(config.headers["Cache-Control"]).toBe("no-cache");
    expect(config.headers.Pragma).toBe("no-cache");
  });

  it("boardRows exige la etiqueta entera y descarta montos en cero", () => {
    const rows = boardRows(
      "x",
      [
        { label: "Pesos Argentinos por Dolar", buy: "1500", sell: "1750" },
        { label: "Peso Argentino", buy: "0", sell: "0.035" },
        { label: "Dólar", buy: "40,30", sell: "42,80" },
        { label: "Dolar", buy: "1", sell: "2" },
      ],
      { "Peso Argentino": { code: "ARS", type: "" }, Dólar: { code: "USD", type: "" } },
      (v) => Number(v.replace(",", ".")) || 0,
    );
    expect(rows).toEqual([{ code: "USD", type: "", name: "Dólar", buy: 40.3, sell: 42.8 }]);
  });
});
